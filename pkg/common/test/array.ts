// node --test test/array.ts

import assert from "node:assert/strict"
import { describe, it } from "node:test"
import * as Common from "../index.ts"

describe("array", () => {
	it("指定範囲のインデックスから配列を生成する", () => {
		assert.deepEqual(Common.array(0, 4, (i) => i * 2), [0, 2, 4, 6])
		assert.deepEqual(Common.array(-2, 2, (i) => i), [-2, -1, 0, 1])
	})

	it("undefined を返した要素を除外する", () => {
		assert.deepEqual(Common.array(0, 5, (i) => (i % 2 === 0 ? i : undefined)), [0, 2, 4])
	})

	it("start >= end のときは空配列を返す", () => {
		assert.deepEqual(Common.array(3, 3, (i) => i), [])
		assert.deepEqual(Common.array(5, 2, (i) => i), [])
	})
})

describe("count", () => {
	it("条件に一致する要素数を返す", () => {
		assert.equal(Common.count([1, 2, 3, 4, 5], (n) => n % 2 === 0), 2)
		assert.equal(Common.count([1, 2, 3], (n) => n > 0), 3)
		assert.equal(Common.count([1, 2, 3], (n) => n > 10), 0)
		assert.equal(Common.count([], () => true), 0)
	})

	it("Set やジェネレータなどの Iterable を受け取れる", () => {
		assert.equal(Common.count(new Set(["a", "bb", "ccc"]), (s) => s.length >= 2), 2)
		function* gen() {
			yield 1
			yield 2
			yield 3
		}
		assert.equal(Common.count(gen(), (n) => n >= 2), 2)
	})
})

describe("first", () => {
	it("先頭要素を返す", () => {
		assert.equal(Common.first([10, 20, 30]), 10)
		assert.equal(Common.first([42]), 42)
		assert.equal(Common.first(["a", "b"] as const), "a")
	})

	it("falsy な先頭要素をそのまま返す", () => {
		assert.equal(Common.first([0, 1]), 0)
		assert.equal(Common.first(["", "a"]), "")
		assert.equal(Common.first([false, true]), false)
	})

	it("空配列・undefined・先頭が undefined の場合は null を返す", () => {
		assert.equal(Common.first([]), null)
		assert.equal(Common.first(undefined), null)
		assert.equal(Common.first([undefined, 1]), null)
	})
})

describe("last", () => {
	it("末尾要素を返す", () => {
		assert.equal(Common.last([10, 20, 30]), 30)
		assert.equal(Common.last([42]), 42)
		assert.equal(Common.last(["a", "b"] as const), "b")
	})

	it("falsy な末尾要素をそのまま返す", () => {
		assert.equal(Common.last([1, 0]), 0)
		assert.equal(Common.last(["a", ""]), "")
		assert.equal(Common.last([true, false]), false)
	})

	it("空配列・undefined・末尾が undefined の場合は null を返す", () => {
		assert.equal(Common.last([]), null)
		assert.equal(Common.last(undefined), null)
		assert.equal(Common.last([1, undefined]), null)
	})
})

describe("proxyArray", () => {
	it("first / last で先頭と末尾を取得できる", () => {
		const a = Common.proxyArray([10, 20, 30])
		assert.equal(a.first, 10)
		assert.equal(a.last, 30)

		const single = Common.proxyArray([0])
		assert.equal(single.first, 0)
		assert.equal(single.last, 0)

		const empty = Common.proxyArray<number>([])
		assert.equal(empty.first, null)
		assert.equal(empty.last, null)
	})

	it("配列変更が動的に反映され、通常の配列操作も使える", () => {
		const a = Common.proxyArray<string>([])
		a.push("x")
		assert.equal(a.first, "x")
		assert.equal(a.last, "x")

		a.push("y", "z")
		assert.equal(a.length, 3)
		assert.equal(a.first, "x")
		assert.equal(a.last, "z")
		assert.deepEqual(a.map((s) => s.toUpperCase()), ["X", "Y", "Z"])

		a.pop()
		assert.equal(a.last, "y")

		a[0] = "a"
		a[1] = "b"
		assert.equal(a.first, "a")
		assert.equal(a.last, "b")
	})

	it("first / last への代入を拒否し target 配列を汚染しない", () => {
		const raw = [10, 20]
		const a = Common.proxyArray(raw)
		assert.throws(() => {
			;(a as unknown as Record<string, unknown>)["first"] = 99
		}, TypeError)
		assert.throws(() => {
			;(a as unknown as Record<string, unknown>)["last"] = 99
		}, TypeError)
		assert.equal(Object.hasOwn(raw, "first"), false)
		assert.equal(Object.hasOwn(raw, "last"), false)
		assert.equal(a.first, 10)
		assert.equal(a.last, 20)
	})

	it("first / last への Object.defineProperty を拒否し target 配列を汚染しない", () => {
		const raw = [10, 20]
		const a = Common.proxyArray(raw)
		assert.throws(() => {
			Object.defineProperty(a, "first", { value: 99 })
		}, TypeError)
		assert.throws(() => {
			Object.defineProperty(a, "last", { value: 99 })
		}, TypeError)
		assert.equal(Object.hasOwn(raw, "first"), false)
		assert.equal(Object.hasOwn(raw, "last"), false)
		assert.equal(a.first, 10)
		assert.equal(a.last, 20)
	})

	it("in 演算子で first / last の存在を判定できる", () => {
		const a = Common.proxyArray([10, 20])
		assert.equal("first" in a, true)
		assert.equal("last" in a, true)
		assert.equal("nonexistent" in a, false)

		const empty = Common.proxyArray<number>([])
		assert.equal("first" in empty, true)
		assert.equal("last" in empty, true)
	})
})
