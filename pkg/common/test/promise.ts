// node --test test/promise.ts

import assert from "node:assert/strict"
import { describe, it } from "node:test"
import * as Common from "../index.ts"

describe("DeferredPromise", () => {
	it("resolve で promise が解決する", async () => {
		const deferred = new Common.DeferredPromise<number>()
		deferred.resolve(123)
		assert.equal(await deferred.promise, 123)
	})

	it("reject で promise が拒否される", async () => {
		const deferred = new Common.DeferredPromise<number>()
		const err = new Error("failed")
		deferred.reject(err)
		await assert.rejects(deferred.promise, (e) => e === err)
	})

	it("解決後の再 resolve / reject は結果を変えない", async () => {
		const deferred = new Common.DeferredPromise<string>()
		deferred.resolve("first")
		deferred.resolve("second")
		deferred.reject(new Error("ignored"))
		assert.equal(await deferred.promise, "first")
	})
})

describe("SleepPromise", () => {
	it("指定時間経過後に resolve する", async (t) => {
		t.mock.timers.enable({ apis: ["setTimeout"] })

		let resolved = false
		const p = Common.SleepPromise(1000).then(() => {
			resolved = true
		})

		t.mock.timers.tick(999)
		await Promise.resolve()
		assert.equal(resolved, false)

		t.mock.timers.tick(1)
		await p
		assert.equal(resolved, true)
	})
})
