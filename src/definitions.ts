import {
	combineRgb,
	type CompanionActionDefinitions,
	type CompanionFeedbackDefinitions,
	type CompanionPresetDefinitions,
	type CompanionPresetSection,
	type CompanionVariableDefinitions,
	type DropdownChoice,
} from '@companion-module/base'
import {
	AUX_COUNT,
	BLACK,
	destinations,
	destinationVariable,
	type SwitcherCommand,
	type SwitcherInput,
} from './switcher.js'
import type { ModuleTypes } from './types.js'

const RED = combineRgb(204, 0, 0)
const GREEN = combineRgb(0, 153, 0)
const AMBER = combineRgb(255, 191, 0)
const WHITE = combineRgb(255, 255, 255)
const BLACK_BG = combineRgb(0, 0, 0)

/** What the definitions need from the running instance. */
export interface DefinitionContext {
	inputs: SwitcherInput[]
	state: { program: number; preview: number; aux: number[] }
	send(command: SwitcherCommand): Promise<void>
}

export const sourceChoices = (inputs: SwitcherInput[]): DropdownChoice<number>[] => [
	{ id: BLACK, label: 'Black' },
	...inputs.map((i) => ({ id: i.id, label: i.longName })),
]

const auxChoices = (): DropdownChoice<number>[] =>
	Array.from({ length: AUX_COUNT }, (_, i) => ({ id: i + 1, label: `Aux ${i + 1}` }))

export function actionDefinitions(ctx: DefinitionContext): CompanionActionDefinitions<ModuleTypes['actions']> {
	const sources = sourceChoices(ctx.inputs)
	const source = { type: 'dropdown', id: 'source', label: 'Source', default: 1, choices: sources } as const
	const aux = { type: 'dropdown', id: 'aux', label: 'Aux', default: 1, choices: auxChoices() } as const

	return {
		route: {
			name: 'Route source to destination',
			description: 'Puts a source on Program, Preview or an Aux output in one step.',
			options: [
				source,
				{
					type: 'dropdown',
					id: 'destination',
					label: 'Destination',
					default: 'program',
					choices: destinations(),
				},
			],
			callback: async ({ options }) => {
				const src = Number(options.source)
				const dst = String(options.destination)
				if (dst === 'program') return ctx.send({ cmd: 'program', source: src })
				if (dst === 'preview') return ctx.send({ cmd: 'preview', source: src })
				return ctx.send({ cmd: 'aux', aux: Number(dst.replace('aux', '')), source: src })
			},
		},
		program: {
			name: 'Program: select source',
			options: [source],
			callback: async ({ options }) => ctx.send({ cmd: 'program', source: Number(options.source) }),
		},
		preview: {
			name: 'Preview: select source',
			options: [source],
			callback: async ({ options }) => ctx.send({ cmd: 'preview', source: Number(options.source) }),
		},
		cut: {
			name: 'Cut',
			options: [],
			callback: async () => ctx.send({ cmd: 'cut' }),
		},
		auto: {
			name: 'Auto',
			description: 'Swaps Program and Preview. The training switcher has no transitions.',
			options: [],
			callback: async () => ctx.send({ cmd: 'auto' }),
		},
		aux: {
			name: 'Aux: select source',
			options: [aux, source],
			callback: async ({ options }) =>
				ctx.send({ cmd: 'aux', aux: Number(options.aux), source: Number(options.source) }),
		},
	}
}

export function feedbackDefinitions(ctx: DefinitionContext): CompanionFeedbackDefinitions<ModuleTypes['feedbacks']> {
	const input = {
		type: 'dropdown',
		id: 'input',
		label: 'Input',
		default: 1,
		choices: ctx.inputs.map((i) => ({ id: i.id, label: i.longName })),
	} as const

	return {
		program_tally: {
			type: 'boolean',
			name: 'Tally: Program',
			description: 'True while the input is on Program.',
			defaultStyle: { bgcolor: RED, color: WHITE },
			options: [input],
			callback: ({ options }) => ctx.state.program === Number(options.input),
		},
		preview_tally: {
			type: 'boolean',
			name: 'Tally: Preview',
			description: 'True while the input is on Preview.',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [input],
			callback: ({ options }) => ctx.state.preview === Number(options.input),
		},
		aux_source: {
			type: 'boolean',
			name: 'Aux: source is',
			defaultStyle: { bgcolor: AMBER, color: BLACK_BG },
			options: [
				{ type: 'dropdown', id: 'aux', label: 'Aux', default: 1, choices: auxChoices() },
				{ type: 'dropdown', id: 'source', label: 'Source', default: 1, choices: sourceChoices(ctx.inputs) },
			],
			callback: ({ options }) => ctx.state.aux[Number(options.aux) - 1] === Number(options.source),
		},
	}
}

export function variableDefinitions(inputs: SwitcherInput[]): CompanionVariableDefinitions<ModuleTypes['variables']> {
	const defs: Record<string, { name: string }> = {
		program_source: { name: 'Program source (id)' },
		program_label: { name: 'Program source (name)' },
		preview_source: { name: 'Preview source (id)' },
		preview_label: { name: 'Preview source (name)' },
	}
	for (const d of destinations()) defs[destinationVariable(d.id)] = { name: `${d.label}: active source` }
	for (const i of inputs) defs[`src_label_${i.id}`] = { name: `Input ${i.id} label` }
	return defs as CompanionVariableDefinitions<ModuleTypes['variables']>
}

export function variableValues(
	inputs: SwitcherInput[],
	state: DefinitionContext['state'],
	name: (id: number) => string,
): Partial<ModuleTypes['variables']> {
	const values: Record<string, string | number> = {
		program_source: state.program,
		program_label: name(state.program),
		preview_source: state.preview,
		preview_label: name(state.preview),
		[destinationVariable('program')]: state.program,
		[destinationVariable('preview')]: state.preview,
	}
	state.aux.forEach((src, i) => {
		values[destinationVariable(`aux${i + 1}`)] = src
	})
	for (const i of inputs) values[`src_label_${i.id}`] = i.longName
	return values as Partial<ModuleTypes['variables']>
}

export function presetDefinitions(inputs: SwitcherInput[]): {
	structure: CompanionPresetSection<ModuleTypes>[]
	presets: CompanionPresetDefinitions<ModuleTypes>
} {
	const presets: CompanionPresetDefinitions<ModuleTypes> = {}
	const programIds: string[] = []
	const previewIds: string[] = []
	for (const i of inputs) {
		presets[`program_${i.id}`] = {
			type: 'simple',
			name: `Program ${i.longName}`,
			style: { text: i.shortName, size: '18', color: WHITE, bgcolor: BLACK_BG },
			steps: [{ down: [{ actionId: 'program', options: { source: i.id } }], up: [] }],
			feedbacks: [{ feedbackId: 'program_tally', options: { input: i.id }, style: { bgcolor: RED, color: WHITE } }],
		}
		programIds.push(`program_${i.id}`)
		presets[`preview_${i.id}`] = {
			type: 'simple',
			name: `Preview ${i.longName}`,
			style: { text: i.shortName, size: '18', color: WHITE, bgcolor: BLACK_BG },
			steps: [{ down: [{ actionId: 'preview', options: { source: i.id } }], up: [] }],
			feedbacks: [{ feedbackId: 'preview_tally', options: { input: i.id }, style: { bgcolor: GREEN, color: WHITE } }],
		}
		previewIds.push(`preview_${i.id}`)
	}
	for (const [id, text] of [
		['cut', 'CUT'],
		['auto', 'AUTO'],
	] as const) {
		presets[id] = {
			type: 'simple',
			name: text,
			style: { text, size: '18', color: WHITE, bgcolor: BLACK_BG },
			steps: [{ down: [{ actionId: id, options: {} }], up: [] }],
			feedbacks: [],
		}
	}
	return {
		structure: [
			{ id: 'program', name: 'Program', definitions: programIds },
			{ id: 'preview', name: 'Preview', definitions: previewIds },
			{ id: 'transition', name: 'Transition', definitions: ['cut', 'auto'] },
		],
		presets,
	}
}
