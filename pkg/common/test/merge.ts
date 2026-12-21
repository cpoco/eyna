// node --test test/merge.ts

import assert from "node:assert/strict"
import { describe, it } from "node:test"
import * as Common from "../index.ts"

describe("merge", () => {
	it("配列とオブジェクト以外は何もしない", () => {
		const cases: [unknown, unknown][] = [
			[1, 2],
			["x", "y"],
			[null, null],
			[null, undefined],
			[null, {}],
			[null, []],
			[undefined, null],
			[undefined, undefined],
			[undefined, {}],
			[undefined, []],
		]
		for (const [target, source] of cases) {
			const expected = target
			Common.merge(target, source)
			assert.equal(target, expected)
		}
	})

	it("型が違う場合は何もしない", () => {
		for (const source of [null, undefined, {}]) {
			const target: unknown[] = []
			Common.merge(target, source)
			assert.deepEqual(target, [])
		}
		for (const source of [null, undefined, []]) {
			const target: Record<string, unknown> = {}
			Common.merge(target, source)
			assert.deepEqual(target, {})
		}
	})

	it("配列をマージする", () => {
		const cases: [unknown[], unknown[], unknown[]][] = [
			[[], [], []],
			[[], [1], [1]],
			[[1, 2], [], [1, 2]],
			[[1, 2], [3], [3, 2]],
		]
		for (const [target, source, expected] of cases) {
			Common.merge(target, source)
			assert.deepEqual(target, expected)
		}
	})

	it("オブジェクトをマージする", () => {
		const cases: [Record<string, unknown>, Record<string, unknown>, Record<string, unknown>][] = [
			[{}, {}, {}],
			[{}, { x: "x1" }, { x: "x1" }],
			[{ x: "x1" }, { y: "y1" }, { x: "x1", y: "y1" }],
			[{ x: "x1" }, { x: "x2", y: "y2" }, { x: "x2", y: "y2" }],
			[{ x: "x1" }, { x: [1, 2] }, { x: [1, 2] }],
			[{ x: [1, 2] }, { x: [3] }, { x: [3, 2] }],
			[{ a: { x: 1, y: 2 } }, { a: { y: 20, z: 3 } }, { a: { x: 1, y: 20, z: 3 } }],
			[{ a: { x: 1 } }, { a: { b: { c: 2 } } }, { a: { x: 1, b: { c: 2 } } }],
		]
		for (const [target, source, expected] of cases) {
			Common.merge(target, source)
			assert.deepEqual(target, expected)
		}
	})

	it("特殊な型は undefined になる（オブジェクト）", () => {
		class Custom {}
		const target: Record<string, unknown> = {}
		Common.merge(target, {
			undefined: undefined,
			null: null,
			boolean: false,
			nan: NaN,
			number: 0,
			bigint: 0n,
			string: "string",
			array: [],
			dict: {},
			reg: /./,
			symbol: Symbol("symbol"),
			func: () => {},
			date: new Date(),
			error: new Error(),
			promise: new Promise(() => {}),
			custom: new Custom(),
		})
		assert.deepEqual(target, {
			undefined: undefined,
			null: null,
			boolean: false,
			nan: NaN,
			number: 0,
			bigint: 0n,
			string: "string",
			array: [],
			dict: {},
			reg: undefined,
			symbol: undefined,
			func: undefined,
			date: undefined,
			error: undefined,
			promise: undefined,
			custom: undefined,
		})
	})

	it("特殊な型は undefined になる（配列）", () => {
		class Custom {}
		const target: unknown[] = []
		Common.merge(target, [
			undefined,
			null,
			false,
			NaN,
			0,
			0n,
			"string",
			[],
			{},
			/./,
			Symbol("symbol"),
			() => {},
			new Date(),
			new Error(),
			new Promise(() => {}),
			new Custom(),
		])
		assert.deepEqual(target, [
			undefined,
			null,
			false,
			NaN,
			0,
			0n,
			"string",
			[],
			{},
			undefined,
			undefined,
			undefined,
			undefined,
			undefined,
			undefined,
			undefined,
		])
	})

	it("プロトタイプ汚染しない", () => {
		{
			const target: Record<string, unknown> = {}
			Common.merge(target, JSON.parse("{\"__proto__\":{\"polluted\":true}}"))
			assert.deepEqual(target, {})
			assert.equal(Object.hasOwn(Object.prototype, "polluted"), false)
			assert.equal(({} as Record<string, unknown>)["polluted"], undefined)
		}
		{
			const target: Record<string, unknown> = {}
			Common.merge(target, { nested: JSON.parse("{\"__proto__\":{\"polluted\":true}}") })
			assert.deepEqual(target, { nested: {} })
			assert.equal(Object.hasOwn(Object.prototype, "polluted"), false)
			assert.equal(({} as Record<string, unknown>)["polluted"], undefined)
		}
		{
			const target: Record<string, unknown> = {}
			Common.merge(target, JSON.parse("{\"constructor\":{\"prototype\":{\"polluted\":true}}}"))
			assert.deepEqual(target, {})
			assert.equal(Object.hasOwn(Object.prototype, "polluted"), false)
			assert.equal(({} as Record<string, unknown>)["polluted"], undefined)
		}
		{
			const target: Record<string, unknown> = {}
			Common.merge(target, { prototype: { polluted: true } })
			assert.deepEqual(target, {})
			assert.equal(Object.hasOwn(target, "prototype"), false)
		}
	})

	it("プロトタイプ継承オブジェクトはマージ対象外で継承プロパティを書き換えない", () => {
		const proto = { inherited: { a: 1 } }
		const target = Object.create(proto) as Record<string, unknown>
		Common.merge(target, { inherited: { b: 2 } })
		assert.equal(proto.inherited.a, 1)
		assert.equal(Object.hasOwn(proto.inherited, "b"), false)
		assert.equal(Object.hasOwn(target, "inherited"), false)
		assert.equal(target["inherited"], proto.inherited)
	})

	it("循環参照でスタックオーバーフローしない", () => {
		{
			const source: Record<string, unknown> = { a: 1 }
			source["self"] = source
			const target: Record<string, unknown> = {}
			Common.merge(target, source)
			assert.deepEqual(target, { a: 1 })
			assert.equal(Object.hasOwn(target, "self"), false)
		}
		{
			const a: Record<string, unknown> = { name: "a" }
			const b: Record<string, unknown> = { name: "b", a }
			a["b"] = b
			const target: Record<string, unknown> = {}
			Common.merge(target, a)
			assert.deepEqual(target, { name: "a", b: { name: "b" } })
		}
		{
			const source: unknown[] = [1]
			source.push(source)
			const target: unknown[] = []
			Common.merge(target, source)
			assert.deepEqual(target, [1])
		}
		{
			const target: Record<string, unknown> = { x: 1 }
			const source = { y: 2, ref: target }
			Common.merge(target, source)
			assert.deepEqual(target, { x: 1, y: 2 })
			assert.equal(Object.hasOwn(target, "ref"), false)
		}
		{
			const sub: Record<string, unknown> = { x: 1 }
			const target: Record<string, unknown> = { a: sub }
			Common.merge(target, { a: { y: 2, b: sub } })
			assert.deepEqual(target, { a: { x: 1, y: 2 } })
			assert.equal(Object.hasOwn(sub, "b"), false)
		}
		{
			const sub: unknown[] = [1]
			const target: unknown[] = [sub]
			Common.merge(target, [[2, sub]])
			assert.deepEqual(target, [[2]])
		}
		{
			const sub: Record<string, unknown> = {}
			sub["self"] = sub
			const target: Record<string, unknown> = { a: sub }
			Common.merge(target, { a: { self: { x: 1 }, back: sub } })
			assert.equal(sub["x"], 1)
			assert.equal(Object.hasOwn(sub, "back"), false)
		}
		{
			const sub: Record<string, unknown> = { x: 1 }
			const target: Record<string, unknown> = { a: sub }
			Common.merge(target, { a: sub })
			assert.equal(target["a"], sub)
			assert.deepEqual(sub, { x: 1 })
		}
	})

	it("循環ではない共有参照（DAG）は両方マージされる", () => {
		const shared = { x: 1 }
		const target: Record<string, unknown> = {}
		Common.merge(target, { a: shared, b: shared })
		assert.deepEqual(target, { a: { x: 1 }, b: { x: 1 } })
		assert.notEqual(target["a"], target["b"])
	})

	it("Object.create(null) をマージできる", () => {
		{
			const target = Object.assign(Object.create(null), { a: 1, nested: Object.assign(Object.create(null), { x: 1 }) })
			const source = Object.assign(Object.create(null), { b: 2, nested: Object.assign(Object.create(null), { y: 2 }) })
			Common.merge(target, source)
			assert.equal(Object.getPrototypeOf(target), null)
			assert.equal(target["a"], 1)
			assert.equal(target["b"], 2)
			assert.equal(target["nested"]["x"], 1)
			assert.equal(target["nested"]["y"], 2)
		}
		{
			const target: Record<string, unknown> = { a: 1 }
			const source = Object.assign(Object.create(null), { b: 2, nested: Object.assign(Object.create(null), { x: 1 }) })
			Common.merge(target, source)
			assert.deepEqual(target, { a: 1, b: 2, nested: { x: 1 } })
		}
	})

	it("target と source が同一参照の場合は何もしない", () => {
		const dict = { a: 1, nested: { b: 2 } }
		Common.merge(dict, dict)
		assert.deepEqual(dict, { a: 1, nested: { b: 2 } })

		const arr = [1, [2, 3]]
		Common.merge(arr, arr)
		assert.deepEqual(arr, [1, [2, 3]])
	})
})
