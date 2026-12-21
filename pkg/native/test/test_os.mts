// node --import tsx --test pkg/native/test/test_os.mts

import assert from "node:assert/strict"
import { describe, it } from "node:test"

import * as native from "@eyna/native/lib/browser.ts"

describe("os", () => {
	it("isElevated は boolean を返す", () => {
		assert.equal(typeof native.isElevated(), "boolean")
	})

	it("getVolume で1件以上のボリュームを取得できる", async () => {
		const v = await native.getVolume()
		assert(0 < v.length)
	})
})
