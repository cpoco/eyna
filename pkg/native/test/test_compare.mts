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

	it("チャンク境界サイズおよび端数ありのファイルも正しく比較できる", async () => {
		const exact = Buffer.alloc(4096, 0x61)
		await fs.writeFile(path.join(DIR, "file1"), exact)
		await fs.writeFile(path.join(DIR, "file2"), exact)
		assert.equal(await native.compare(path.join(DIR, "file1"), path.join(DIR, "file2")), true)

		const over1 = Buffer.alloc(4096 + 17, 0x62)
		const over2 = Buffer.from(over1)
		await fs.writeFile(path.join(DIR, "file1"), over1)
		await fs.writeFile(path.join(DIR, "file2"), over2)
		assert.equal(await native.compare(path.join(DIR, "file1"), path.join(DIR, "file2")), true)

		over2[over2.length - 1] = 0x63
		await fs.writeFile(path.join(DIR, "file2"), over2)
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

		const hardlink = path.join(DIR, "file1_hardlink")
		await fs.link(path.join(DIR, "file1"), hardlink)
		await assert.rejects(
			async () => await native.compare(path.join(DIR, "file1"), hardlink),
			(err) => err === ERROR.FAILED,
		)

		const sub = path.join(DIR, "sub")
		const subLink = path.join(DIR, "sub_link")
		await native.createDirectory(sub)
		await native.createFile(path.join(sub, "f"))
		await native.createSymlink(subLink, sub)
		await assert.rejects(
			async () => await native.compare(path.join(sub, "f"), path.join(subLink, "f")),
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
