// The generic training switcher's control protocol: newline-delimited JSON over TCP.
// See go/tally-trainer-desktop/generic in the Buttons repository.

import { EventEmitter } from 'node:events'
import net from 'node:net'

export const DEFAULT_PORT = 9920
export const AUX_COUNT = 3
export const BLACK = 0

export interface SwitcherInput {
	id: number
	longName: string
	shortName: string
}

export interface SwitcherState {
	inputs: SwitcherInput[]
	program: number
	preview: number
	aux: number[]
}

/** The inputs the switcher starts with, so ports and dropdowns exist before the first connection. */
export const DEFAULT_INPUTS: SwitcherInput[] = [
	{ id: 1, longName: 'Camera 1', shortName: 'CAM1' },
	{ id: 2, longName: 'Camera 2', shortName: 'CAM2' },
	{ id: 3, longName: 'Camera 3', shortName: 'CAM3' },
	{ id: 4, longName: 'Camera 4', shortName: 'CAM4' },
	{ id: 5, longName: 'VT 1', shortName: 'VT1' },
	{ id: 6, longName: 'VT 2', shortName: 'VT2' },
	{ id: 7, longName: 'Graphics', shortName: 'GFX' },
	{ id: 8, longName: 'Bars', shortName: 'BARS' },
]

export type DestinationId = 'program' | 'preview' | `aux${number}`

/** Destinations of the route action: the two buses and the Aux outputs. Their ids are stable. */
export function destinations(): { id: DestinationId; label: string }[] {
	return [
		{ id: 'program', label: 'M/E 1 Program' },
		{ id: 'preview', label: 'M/E 1 Preview' },
		...Array.from({ length: AUX_COUNT }, (_, i) => ({ id: `aux${i + 1}` as DestinationId, label: `Aux ${i + 1}` })),
	]
}

/** The active-source variable of a destination, as the Buttons routing middleware reads it. */
export const destinationVariable = (dst: DestinationId): `dst_${DestinationId}_src` => `dst_${dst}_src`

/** Commands the switcher takes. `aux` is 1-based. */
export type SwitcherCommand =
	| { cmd: 'program'; source: number }
	| { cmd: 'preview'; source: number }
	| { cmd: 'cut' }
	| { cmd: 'auto' }
	| { cmd: 'aux'; aux: number; source: number }

/** Splits complete lines out of a TCP byte stream, keeping an incomplete tail for the next chunk. */
export function splitLines(buffered: string, chunk: string): { lines: string[]; rest: string } {
	const parts = (buffered + chunk).split('\n')
	const rest = parts.pop() ?? ''
	return { lines: parts.map((l) => l.trim()).filter(Boolean), rest }
}

/** Reads one state message, or returns undefined for anything else. */
export function parseState(line: string): SwitcherState | { error: string } | undefined {
	let msg: unknown
	try {
		msg = JSON.parse(line)
	} catch {
		return undefined
	}
	if (typeof msg !== 'object' || msg === null) return undefined
	const m = msg as Record<string, unknown>
	if (m.type === 'error') return { error: String(m.message) }
	if (m.type !== 'state') return undefined
	const inputs = Array.isArray(m.inputs)
		? m.inputs
				.filter((i): i is Record<string, unknown> => typeof i === 'object' && i !== null)
				.map((i) => ({ id: Number(i.id), longName: String(i.longName), shortName: String(i.shortName) }))
		: DEFAULT_INPUTS
	return {
		inputs,
		program: Number(m.program),
		preview: Number(m.preview),
		aux: Array.isArray(m.aux) ? m.aux.map(Number) : [],
	}
}

export type ClientStatus = 'connecting' | 'connected' | 'disconnected'

interface SwitcherClientEvents {
	status: [status: ClientStatus, message?: string]
	state: [state: SwitcherState]
	switcherError: [message: string]
}

/** A connection to the switcher that reconnects until destroyed. */
export class SwitcherClient extends EventEmitter<SwitcherClientEvents> {
	readonly #host: string
	readonly #port: number
	#socket: net.Socket | null = null
	#buffer = ''
	#retry: NodeJS.Timeout | undefined
	#stopped = false

	constructor(host: string, port: number) {
		super()
		this.#host = host
		this.#port = port
	}

	connect(): void {
		this.#stopped = false
		this.#open()
	}

	#open(): void {
		if (this.#stopped) return
		this.emit('status', 'connecting')
		const socket = net.createConnection({ host: this.#host, port: this.#port })
		this.#socket = socket
		this.#buffer = ''
		socket.setEncoding('utf8')
		socket.setKeepAlive(true, 5000)
		socket.on('connect', () => this.emit('status', 'connected'))
		socket.on('data', (chunk: string) => {
			const { lines, rest } = splitLines(this.#buffer, chunk)
			this.#buffer = rest
			for (const line of lines) this.#handle(line)
		})
		socket.on('error', (err) => this.emit('status', 'disconnected', err.message))
		socket.on('close', () => {
			if (this.#socket === socket) this.#socket = null
			if (this.#stopped) return
			this.emit('status', 'disconnected', `Connection to ${this.#host}:${this.#port} closed`)
			this.#retry = setTimeout(() => this.#open(), 2000)
		})
	}

	#handle(line: string): void {
		const parsed = parseState(line)
		if (!parsed) return
		if ('error' in parsed) this.emit('switcherError', parsed.error)
		else this.emit('state', parsed)
	}

	/** Sends one command. Resolves once it is written; the new state arrives as a 'state' event. */
	async send(command: SwitcherCommand): Promise<void> {
		const socket = this.#socket
		if (!socket || socket.connecting || socket.destroyed) {
			throw new Error('Not connected to the switcher')
		}
		await new Promise<void>((resolve, reject) => {
			socket.write(JSON.stringify(command) + '\n', (err) => (err ? reject(err) : resolve()))
		})
	}

	destroy(): void {
		this.#stopped = true
		clearTimeout(this.#retry)
		this.#socket?.destroy()
		this.#socket = null
	}
}
