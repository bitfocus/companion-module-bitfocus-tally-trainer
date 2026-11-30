import {
	type CompanionStaticUpgradeScript,
	InstanceBase,
	InstanceStatus,
	Regex,
	type SomeCompanionConfigField,
} from '@companion-module/base'
import {
	actionDefinitions,
	type DefinitionContext,
	feedbackDefinitions,
	presetDefinitions,
	variableDefinitions,
	variableValues,
} from './definitions.js'
import {
	AUX_COUNT,
	BLACK,
	DEFAULT_INPUTS,
	DEFAULT_PORT,
	SwitcherClient,
	type SwitcherCommand,
	type SwitcherInput,
	type SwitcherState,
} from './switcher.js'
import type { ModuleConfig, ModuleTypes } from './types.js'

export default class TallyTrainerInstance extends InstanceBase<ModuleTypes> implements DefinitionContext {
	config: ModuleConfig = { host: '127.0.0.1', port: DEFAULT_PORT }
	inputs: SwitcherInput[] = DEFAULT_INPUTS
	state: DefinitionContext['state'] = { program: 1, preview: 2, aux: Array<number>(AUX_COUNT).fill(BLACK) }
	#client: SwitcherClient | null = null

	async init(config: ModuleConfig): Promise<void> {
		this.config = config
		this.updateDefinitions()
		this.start()
	}

	async destroy(): Promise<void> {
		this.#client?.destroy()
		this.#client = null
	}

	async configUpdated(config: ModuleConfig): Promise<void> {
		this.config = config
		this.start()
	}

	getConfigFields(): SomeCompanionConfigField[] {
		return [
			{
				type: 'static-text',
				id: 'info',
				width: 12,
				label: 'Information',
				value:
					'Controls the generic training video switcher in the Bitfocus Tally Trainer app. Choose Generic as the switcher type in the app, then enter the address of the computer it runs on.',
			},
			{
				type: 'textinput',
				id: 'host',
				label: 'Tally Trainer address',
				width: 8,
				default: '127.0.0.1',
				regex: Regex.HOSTNAME,
			},
			{
				type: 'number',
				id: 'port',
				label: 'Control port',
				width: 4,
				default: DEFAULT_PORT,
				min: 1,
				max: 65535,
			},
		]
	}

	start(): void {
		this.#client?.destroy()
		const client = new SwitcherClient(this.config.host || '127.0.0.1', Number(this.config.port) || DEFAULT_PORT)
		this.#client = client
		client.on('status', (status, message) => {
			if (status === 'connected') this.updateStatus(InstanceStatus.Ok)
			else if (status === 'connecting') this.updateStatus(InstanceStatus.Connecting)
			else this.updateStatus(InstanceStatus.ConnectionFailure, message)
		})
		client.on('state', (state) => this.applyState(state))
		client.on('switcherError', (message) => this.log('warn', `Switcher: ${message}`))
		client.connect()
	}

	applyState(next: SwitcherState): void {
		const inputsChanged = JSON.stringify(next.inputs) !== JSON.stringify(this.inputs)
		this.inputs = next.inputs
		this.state = { program: next.program, preview: next.preview, aux: next.aux }
		if (inputsChanged) this.updateDefinitions()
		this.updateVariables()
		this.checkFeedbacks('program_tally', 'preview_tally', 'aux_source')
	}

	name(id: number): string {
		if (id === BLACK) return 'Black'
		return this.inputs.find((i) => i.id === id)?.longName ?? `Source ${id}`
	}

	async send(command: SwitcherCommand): Promise<void> {
		try {
			if (!this.#client) throw new Error('Not connected to the switcher')
			await this.#client.send(command)
		} catch (err) {
			this.log('warn', `Could not send ${command.cmd}: ${err instanceof Error ? err.message : String(err)}`)
			throw err
		}
	}

	updateDefinitions(): void {
		this.setActionDefinitions(actionDefinitions(this))
		this.setFeedbackDefinitions(feedbackDefinitions(this))
		this.setVariableDefinitions(variableDefinitions(this.inputs))
		this.updateVariables()
		const { structure, presets } = presetDefinitions(this.inputs)
		this.setPresetDefinitions(structure, presets)
	}

	updateVariables(): void {
		this.setVariableValues(variableValues(this.inputs, this.state, (id) => this.name(id)))
	}
}

export const UpgradeScripts: CompanionStaticUpgradeScript<ModuleConfig>[] = []
