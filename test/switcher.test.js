import assert from 'node:assert/strict'
import net from 'node:net'
import { test } from 'node:test'
import { SwitcherClient, destinationVariable, destinations, parseState, splitLines } from '../dist/switcher.js'
import { presetDefinitions, sourceChoices, variableDefinitions, variableValues } from '../dist/definitions.js'

test('splitLines keeps a partial line for the next chunk', () => {
	let r = splitLines('', '{"a":1}\n{"b"')
	assert.deepEqual(r.lines, ['{"a":1}'])
	r = splitLines(r.rest, ':2}\n\n')
	assert.deepEqual(r.lines, ['{"b":2}'])
	assert.equal(r.rest, '')
})

test('parseState reads state and errors, and ignores the rest', () => {
	const s = parseState(
		'{"type":"state","inputs":[{"id":1,"longName":"Camera 1","shortName":"CAM1"}],"program":1,"preview":0,"aux":[0,7,0]}',
	)
	assert.equal(s.program, 1)
	assert.deepEqual(s.aux, [0, 7, 0])
	assert.deepEqual(parseState('{"type":"error","message":"unknown source 99"}'), { error: 'unknown source 99' })
	assert.equal(parseState('not json'), undefined)
	assert.equal(parseState('{"type":"hello"}'), undefined)
})

test('destinations have stable ids and variables', () => {
	assert.deepEqual(
		destinations().map((d) => d.id),
		['program', 'preview', 'aux1', 'aux2', 'aux3'],
	)
	assert.equal(destinationVariable('aux2'), 'dst_aux2_src')
})

test('definitions cover every input and destination', () => {
	const inputs = [
		{ id: 1, longName: 'Camera 1', shortName: 'CAM1' },
		{ id: 2, longName: 'Camera 2', shortName: 'CAM2' },
	]
	assert.deepEqual(
		sourceChoices(inputs).map((c) => c.id),
		[0, 1, 2],
	)
	const defs = variableDefinitions(inputs)
	assert.ok(defs.dst_program_src && defs.dst_aux3_src && defs.src_label_2)
	const values = variableValues(inputs, { program: 2, preview: 0, aux: [1, 0, 0] }, (id) =>
		id ? `Camera ${id}` : 'Black',
	)
	assert.equal(values.dst_program_src, 2)
	assert.equal(values.preview_label, 'Black')
	assert.equal(values.dst_aux1_src, 1)
	const { structure, presets } = presetDefinitions(inputs)
	assert.deepEqual(
		structure.map((s) => s.definitions.length),
		[2, 2, 2],
	)
	assert.equal(presets.program_1.feedbacks[0].feedbackId, 'program_tally')
})

test('client reads state and sends commands', async () => {
	const received = []
	const server = net.createServer((socket) => {
		socket.write(
			JSON.stringify({
				type: 'state',
				inputs: [{ id: 1, longName: 'Camera 1', shortName: 'CAM1' }],
				program: 1,
				preview: 0,
				aux: [0, 0, 0],
			}) + '\n',
		)
		socket.on('data', (d) => received.push(...d.toString().trim().split('\n')))
	})
	await new Promise((r) => server.listen(0, '127.0.0.1', r))
	const client = new SwitcherClient('127.0.0.1', server.address().port)
	const state = new Promise((r) => client.once('state', r))
	client.connect()
	const s = await state
	assert.equal(s.program, 1)
	assert.equal(s.inputs[0].longName, 'Camera 1')
	await client.send({ cmd: 'cut' })
	await new Promise((r) => setTimeout(r, 100))
	assert.deepEqual(
		received.map((l) => JSON.parse(l)),
		[{ cmd: 'cut' }],
	)
	client.destroy()
	server.close()
})
