// node --test test/is.ts

import assert from "node:assert/strict"
import { describe, it } from "node:test"
import * as Common from "../index.ts"

class Custom {}
class TaggedObject {
	get [Symbol.toStringTag]() {
		return "Object"
	}
}

describe("isArray", () => {
	it("配列に対して true を返す", () => {
		assert.equal(Common.isArray([]), true)
		assert.equal(Common.isArray([1, 2, 3]), true)
		assert.equal(Common.isArray(Array(0)), true)
		assert.equal(Common.isArray(new Array(0)), true)
		assert.equal(Common.isArray(Object.assign([], { [Symbol.toStringTag]: "NotArray" })), true)
	})

	it("配列以外に対して false を返す", () => {
		assert.equal(Common.isArray({}), false)
		assert.equal(Common.isArray({ test: null }), false)
		assert.equal(Common.isArray(Object.create(null)), false)
		assert.equal(Common.isArray({ [Symbol.toStringTag]: "Array" }), false)

		assert.equal(Common.isArray(undefined), false)
		assert.equal(Common.isArray(null), false)
		assert.equal(Common.isArray(true), false)
		assert.equal(Common.isArray(false), false)
		assert.equal(Common.isArray(NaN), false)
		assert.equal(Common.isArray(123), false)
		assert.equal(Common.isArray(123n), false)

		assert.equal(Common.isArray("string"), false)
		assert.equal(Common.isArray("0"), false)
		assert.equal(Common.isArray("null"), false)
		assert.equal(Common.isArray("[]"), false)
		assert.equal(Common.isArray("{}"), false)
		assert.equal(Common.isArray(JSON.stringify({})), false)

		assert.equal(Common.isArray(/.*/), false)
		assert.equal(Common.isArray(Symbol("symbol")), false)
		assert.equal(Common.isArray(() => {}), false)
		assert.equal(Common.isArray(new Date()), false)
		assert.equal(Common.isArray(new Error()), false)
		assert.equal(Common.isArray(new Promise(() => {})), false)
		assert.equal(Common.isArray(new Custom()), false)
	})
})

describe("isDict", () => {
	it("オブジェクトに対して true を返す", () => {
		assert.equal(Common.isDict({}), true)
		assert.equal(Common.isDict({ test: null }), true)
		assert.equal(Common.isDict(Object.create(null)), true)
	})

	it("オブジェクト以外に対して false を返す", () => {
		assert.equal(Common.isDict([]), false)
		assert.equal(Common.isDict([1, 2, 3]), false)
		assert.equal(Common.isDict(Array(0)), false)
		assert.equal(Common.isDict(new Array(0)), false)

		assert.equal(Common.isDict(undefined), false)
		assert.equal(Common.isDict(null), false)
		assert.equal(Common.isDict(true), false)
		assert.equal(Common.isDict(false), false)
		assert.equal(Common.isDict(NaN), false)
		assert.equal(Common.isDict(123), false)
		assert.equal(Common.isDict(123n), false)

		assert.equal(Common.isDict("string"), false)
		assert.equal(Common.isDict("0"), false)
		assert.equal(Common.isDict("null"), false)
		assert.equal(Common.isDict("[]"), false)
		assert.equal(Common.isDict("{}"), false)
		assert.equal(Common.isDict(JSON.stringify({})), false)

		assert.equal(Common.isDict(/.*/), false)
		assert.equal(Common.isDict(Symbol("symbol")), false)
		assert.equal(Common.isDict(() => {}), false)
		assert.equal(Common.isDict(new Date()), false)
		assert.equal(Common.isDict(new Error()), false)
		assert.equal(Common.isDict(new Promise(() => {})), false)
		assert.equal(Common.isDict(Object.create({ a: 1 })), false)
		assert.equal(Common.isDict(new Custom()), false)
		assert.equal(Common.isDict(new TaggedObject()), false)
	})
})

describe("isNumber", () => {
	it("数値に対して true を返す", () => {
		assert.equal(Common.isNumber(NaN), true)
		assert.equal(Common.isNumber(123), true)
	})

	it("数値以外に対して false を返す", () => {
		assert.equal(Common.isNumber([]), false)
		assert.equal(Common.isNumber([1, 2, 3]), false)
		assert.equal(Common.isNumber(Array(0)), false)
		assert.equal(Common.isNumber(new Array(0)), false)

		assert.equal(Common.isNumber({}), false)
		assert.equal(Common.isNumber({ test: null }), false)
		assert.equal(Common.isNumber(Object.create(null)), false)

		assert.equal(Common.isNumber(undefined), false)
		assert.equal(Common.isNumber(null), false)
		assert.equal(Common.isNumber(true), false)
		assert.equal(Common.isNumber(false), false)
		assert.equal(Common.isNumber(123n), false)

		assert.equal(Common.isNumber("string"), false)
		assert.equal(Common.isNumber("0"), false)
		assert.equal(Common.isNumber("null"), false)
		assert.equal(Common.isNumber("[]"), false)
		assert.equal(Common.isNumber("{}"), false)
		assert.equal(Common.isNumber(JSON.stringify({})), false)

		assert.equal(Common.isNumber(/.*/), false)
		assert.equal(Common.isNumber(Symbol("symbol")), false)
		assert.equal(Common.isNumber(() => {}), false)
		assert.equal(Common.isNumber(new Date()), false)
		assert.equal(Common.isNumber(new Error()), false)
		assert.equal(Common.isNumber(new Promise(() => {})), false)
		assert.equal(Common.isNumber(new Custom()), false)
	})
})

describe("isString", () => {
	it("文字列に対して true を返す", () => {
		assert.equal(Common.isString("string"), true)
		assert.equal(Common.isString("0"), true)
		assert.equal(Common.isString("null"), true)
		assert.equal(Common.isString("[]"), true)
		assert.equal(Common.isString("{}"), true)
		assert.equal(Common.isString(JSON.stringify({})), true)
	})

	it("文字列以外に対して false を返す", () => {
		assert.equal(Common.isString([]), false)
		assert.equal(Common.isString([1, 2, 3]), false)
		assert.equal(Common.isString(Array(0)), false)
		assert.equal(Common.isString(new Array(0)), false)

		assert.equal(Common.isString({}), false)
		assert.equal(Common.isString({ test: null }), false)
		assert.equal(Common.isString(Object.create(null)), false)

		assert.equal(Common.isString(undefined), false)
		assert.equal(Common.isString(null), false)
		assert.equal(Common.isString(true), false)
		assert.equal(Common.isString(false), false)
		assert.equal(Common.isString(NaN), false)
		assert.equal(Common.isString(123), false)
		assert.equal(Common.isString(123n), false)

		assert.equal(Common.isString(/.*/), false)
		assert.equal(Common.isString(Symbol("symbol")), false)
		assert.equal(Common.isString(() => {}), false)
		assert.equal(Common.isString(new Date()), false)
		assert.equal(Common.isString(new Error()), false)
		assert.equal(Common.isString(new Promise(() => {})), false)
		assert.equal(Common.isString(new Custom()), false)
	})
})
