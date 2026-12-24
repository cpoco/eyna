// node --import tsx --test pkg/native/test/test_time.mts

import assert from "node:assert/strict"
import path from "node:path/posix"
import { before, describe, it } from "node:test"

import * as native from "@eyna/native/lib/browser.ts"

import { ERROR, TEST } from "./_util.mts"

const CTIME = 1735689600_000000000n // 2025/01/01
const MTIME = 1738368000_000000000n // 2025/02/01

describe("setTime", () => {
	const DIR = path.join(TEST, "time")

	before(async () => {
		if (await native.exists(DIR)) {
			await native.moveToTrash(DIR)
		}
		await native.createDirectory(DIR)
	})

	it("ファイルの ctime / mtime を設定できる", async () => {
		const file = path.join(DIR, "file")
		await native.createFile(file)

		await native.setTime(file, CTIME, MTIME)

		const a = await native.getAttribute(file)
		assert.equal(a.length, 1)
		assert.equal(a[0].ctime, CTIME)
		assert.equal(a[0].mtime, MTIME)
	})

	it("ディレクトリの ctime / mtime を設定できる", async () => {
		const dir = path.join(DIR, "dir")
		await native.createDirectory(dir)

		await native.setTime(dir, CTIME, MTIME)

		const a = await native.getAttribute(dir)
		assert.equal(a.length, 1)
		assert.equal(a[0].ctime, CTIME)
		assert.equal(a[0].mtime, MTIME)
	})

	it("シンボリックリンクの ctime / mtime を設定できる", async () => {
		const link = path.join(DIR, "link")
		await native.createSymlink(link, path.join(DIR, "file"))

		await native.setTime(link, CTIME, MTIME)

		const a = await native.getAttribute(link)
		assert.equal(a.length, 2)
		assert.equal(a[0].ctime, CTIME)
		assert.equal(a[0].mtime, MTIME)
	})

	it("1970 年以前（サブ秒あり）の ctime / mtime を設定できる", async () => {
		const file = path.join(DIR, "file_before_epoch")
		await native.createFile(file)

		const ctime = -500_000000n
		const mtime = -1_250000000n
		await native.setTime(file, ctime, mtime)

		const a = await native.getAttribute(file)
		assert.equal(a.length, 1)
		assert.equal(a[0].ctime, ctime)
		assert.equal(a[0].mtime, mtime)
	})

	it("存在しないファイルは FAILED エラーになる", async () => {
		await assert.rejects(
			async () => await native.setTime(path.join(DIR, "test-not-exist-file"), CTIME, MTIME),
			(err) => err === ERROR.FAILED,
		)
	})

	it("不正なパスは INVALID_PATH エラーになる", async () => {
		for (const error_path of ["", ".", "./", "..", "../"]) {
			await assert.rejects(
				async () => await native.setTime(error_path, CTIME, MTIME),
				(err) => err === ERROR.INVALID_PATH,
			)
		}
	})

	it("int64 範囲外の ctime / mtime は INVALID_ARGUMENT エラーになる", async () => {
		const file = path.join(DIR, "file")
		const over = 1n << 63n
		const under = -(1n << 63n) - 1n

		for (const [ctime, mtime] of [[over, MTIME], [under, MTIME], [CTIME, over], [CTIME, under]] as const) {
			await assert.rejects(
				async () => await native.setTime(file, ctime, mtime),
				(err) => err === ERROR.INVALID_ARGUMENT,
			)
		}
	})
})
