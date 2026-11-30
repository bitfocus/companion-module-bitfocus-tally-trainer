import type { DestinationId } from './switcher.js'

export interface ModuleConfig {
	host: string
	port: number
	[key: string]: string | number
}

type SourceOption = { source: number }

/** The module's actions, feedbacks and variables, for type-checked definitions. */
export interface ModuleTypes {
	config: ModuleConfig
	secrets: undefined
	actions: {
		route: { options: SourceOption & { destination: DestinationId } }
		program: { options: SourceOption }
		preview: { options: SourceOption }
		cut: { options: Record<string, never> }
		auto: { options: Record<string, never> }
		aux: { options: SourceOption & { aux: number } }
	}
	feedbacks: {
		program_tally: { type: 'boolean'; options: { input: number } }
		preview_tally: { type: 'boolean'; options: { input: number } }
		aux_source: { type: 'boolean'; options: SourceOption & { aux: number } }
	}
	variables: {
		program_source: number
		program_label: string
		preview_source: number
		preview_label: string
	} & {
		[K in `dst_${DestinationId}_src`]: number
	} & {
		[K in `src_label_${number}`]: string
	}
}
