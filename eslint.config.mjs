import { generateEslintConfig } from '@companion-module/tools/eslint/config.mjs'

const config = await generateEslintConfig({
	enableTypescript: true,
})

export default [
	...config,
	{
		// The tests run against the build in dist/, which isn't published from the repository.
		files: ['test/**/*.js'],
		rules: { 'n/no-unpublished-import': 'off' },
	},
]
