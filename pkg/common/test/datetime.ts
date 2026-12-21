// node --test test/datetime.ts

import assert from "node:assert/strict"
import { describe, it } from "node:test"
import * as Common from "../index.ts"

describe("DateTime", () => {
	it("0n のときはプレースホルダを返す", () => {
		assert.deepEqual(Common.DateTime(0n), {
			date: "----/--/--",
			time: "--:--:--",
		})
	})

	it("1 桁の月日時分秒をゼロ埋めしてフォーマットする", () => {
		const nano = Temporal.ZonedDateTime.from({
			year: 2026,
			month: 1,
			day: 5,
			hour: 9,
			minute: 3,
			second: 7,
			timeZone: Temporal.Now.timeZoneId(),
		}).epochNanoseconds

		assert.deepEqual(Common.DateTime(nano), {
			date: "2026/01/05",
			time: "09:03:07",
		})
	})

	it("2 桁の月日時分秒を正しくフォーマットする", () => {
		const nano = Temporal.ZonedDateTime.from({
			year: 2026,
			month: 12,
			day: 31,
			hour: 23,
			minute: 59,
			second: 58,
			timeZone: Temporal.Now.timeZoneId(),
		}).epochNanoseconds

		assert.deepEqual(Common.DateTime(nano), {
			date: "2026/12/31",
			time: "23:59:58",
		})
	})
})
