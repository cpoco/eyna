// node --import tsx --test pkg/native/test/test_watch.mts

import assert from "node:assert/strict"
import path from "node:path/posix"
import { describe, it } from "node:test"
import timers from "node:timers/promises"

import * as native from "@eyna/native/lib/browser.ts"

import { TEST } from "./_util.mts"

describe("watch", () => {
	const ID = 1

	it("ASCII パスのディレクトリを監視・解除できる", async (t) => {
		const DIR1 = path.join(TEST, "watch1")

		if (await native.exists(DIR1)) {
			await native.moveToTrash(DIR1)
		}
		await native.createDirectory(DIR1)
		native.watch(
			ID,
			DIR1,
			(id, depth, path) => {
				t.diagnostic(`[watch callback] ${id} ${depth} ${path}`)
			},
		)
		await timers.setTimeout(3000)
		await native.createDirectory(path.join(DIR1, "watch2", "d", "dd"))
		await native.createFile(path.join(DIR1, "watch2", "f"))
		await native.createFile(path.join(DIR1, "watch2", "ff"))
		await native.moveToTrash(path.join(DIR1, "watch2", "f"))
		await native.moveToTrash(path.join(DIR1, "watch2", "ff"))
		await native.moveToTrash(path.join(DIR1, "watch2", "d", "dd"))
		await native.moveToTrash(path.join(DIR1, "watch2", "d"))
		await native.moveToTrash(path.join(DIR1, "watch2"))
		await timers.setTimeout(3000)
		native.unwatch(ID)
		await native.moveToTrash(DIR1)
	})

	it("絵文字を含むパスのディレクトリを監視・解除できる", async (t) => {
		const DIR2 = path.join(TEST, "👀")

		if (await native.exists(DIR2)) {
			await native.moveToTrash(DIR2)
		}
		await native.createDirectory(DIR2)
		native.watch(
			ID,
			DIR2,
			(id, depth, path) => {
				t.diagnostic(`[watch callback] ${id} ${depth} ${path}`)
			},
		)
		await timers.setTimeout(3000)
		await native.createDirectory(path.join(DIR2, "👀👀", "📁", "📁📁"))
		await native.createFile(path.join(DIR2, "👀👀", "📝"))
		await native.createFile(path.join(DIR2, "👀👀", "📝📝"))
		await native.moveToTrash(path.join(DIR2, "👀👀", "📝"))
		await native.moveToTrash(path.join(DIR2, "👀👀", "📝📝"))
		await native.moveToTrash(path.join(DIR2, "👀👀", "📁", "📁📁"))
		await native.moveToTrash(path.join(DIR2, "👀👀", "📁"))
		await native.moveToTrash(path.join(DIR2, "👀👀"))
		await timers.setTimeout(3000)
		native.unwatch(ID)
		await native.moveToTrash(DIR2)
	})

	it("存在しないパスの監視は false を返す", () => {
		const notExist = path.join(TEST, "watch-not-exist")
		assert.equal(native.watch(ID, notExist, () => {}), false)
	})
})
