// node --import tsx --test pkg/native/test/test_compare.mts

import assert from "node:assert/strict"
import fs from "node:fs/promises"
import path from "node:path/posix"
import { before, describe, it } from "node:test"

import * as native from "@eyna/native/lib/browser.ts"

import { ERROR, TEST } from "./_util.mts"

describe("compare", () => {
	const DIR = path.join(TEST, "compare")

	before(async () => {
		if (await native.exists(DIR)) {
			await native.moveToTrash(DIR)
		}
		await native.createDirectory(path.join(DIR))
		await native.createFile(path.join(DIR, "file1"))
		await native.createFile(path.join(DIR, "file2"))
	})

	it("空ファイル同士は一致する", async () => {
		assert.equal(await native.compare(path.join(DIR, "file1"), path.join(DIR, "file2")), true)
	})

	it("同じ内容のファイルは一致する", async () => {
		await fs.writeFile(path.join(DIR, "file1"), "test")
		await fs.writeFile(path.join(DIR, "file2"), "test")
		assert.equal(await native.compare(path.join(DIR, "file1"), path.join(DIR, "file2")), true)
	})

	it("内容が異なるファイルは一致しない", async () => {
		await fs.writeFile(path.join(DIR, "file2"), "TEST")
		assert.equal(await native.compare(path.join(DIR, "file1"), path.join(DIR, "file2")), false)
	})

	it("同一ファイル・ディレクトリ・存在しないファイルはエラーになる", async () => {
		await assert.rejects(
			async () => await native.compare(path.join(DIR, "file1"), path.join(DIR, "file1")),
			(err) => err === ERROR.FAILED,
		)

		await assert.rejects(
			async () => await native.compare(path.join(DIR, "file1"), DIR),
			(err) => err === ERROR.FAILED,
		)
		await assert.rejects(
			async () => await native.compare(DIR, path.join(DIR, "file1")),
			(err) => err === ERROR.FAILED,
		)

		await assert.rejects(
			async () => await native.compare(path.join(DIR, "file1"), path.join(DIR, "test-not-exist-file")),
			(err) => err === ERROR.FAILED,
		)
		await assert.rejects(
			async () => await native.compare(path.join(DIR, "test-not-exist-file"), path.join(DIR, "file1")),
			(err) => err === ERROR.FAILED,
		)
	})

	it("不正なパスは INVALID_PATH エラーになる", async () => {
		for (const error_path of ["", ".", "./", "..", "../"]) {
			await assert.rejects(
				async () => await native.compare(path.join(DIR, "file1"), error_path),
				(err) => err === ERROR.INVALID_PATH,
			)
			await assert.rejects(
				async () => await native.compare(error_path, path.join(DIR, "file1")),
				(err) => err === ERROR.INVALID_PATH,
			)
		}
	})
})
