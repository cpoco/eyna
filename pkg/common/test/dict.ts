// node --test test/dict.ts

import assert from "node:assert/strict"
import { describe, it } from "node:test"
import * as Common from "../index.ts"

describe("dict", () => {
	it("指定範囲のインデックスをキーにしたオブジェクトを生成する", () => {
		assert.deepEqual(Common.dict(0, 3, (i) => i * 10), {
			"0": 0,
			"1": 10,
			"2": 20,
		})
		assert.deepEqual(Common.dict(-1, 2, (i) => `v${i}`), {
			"-1": "v-1",
			"0": "v0",
			"1": "v1",
		})
	})

	it("undefined を返したキーを除外する", () => {
		assert.deepEqual(Common.dict(0, 4, (i) => (i % 2 === 1 ? i : undefined)), {
			"1": 1,
			"3": 3,
		})
	})

	it("start >= end のときは空オブジェクトを返す", () => {
		assert.deepEqual(Common.dict(2, 2, (i) => i), {})
		assert.deepEqual(Common.dict(4, 1, (i) => i), {})
	})
})
