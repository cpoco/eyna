// node --import tsx --test pkg/native/test/test_operation.mts

import assert from "node:assert/strict"
import path from "node:path/posix"
import { describe, it } from "node:test"

import * as native from "@eyna/native/lib/browser.ts"

import { ERROR, TEST } from "./_util.mts"

describe("operation", () => {
	it("ファイル・ディレクトリ・シンボリックリンクの作成と存在確認・ゴミ箱移動ができる", async () => {
		const DIR = path.join(TEST, "exists")

		assert.equal(await native.exists(TEST), true)
		assert.equal(await native.exists(path.join(TEST, "fake")), false)

		if (await native.exists(DIR)) {
			await native.moveToTrash(DIR)
		}
		await native.createDirectory(DIR)

		await native.createFile(path.join(DIR, "file"))
		assert.equal(await native.exists(path.join(DIR, "file")), true)

		await native.createSymlink(path.join(DIR, "symlink"), path.join(DIR, "file"))
		assert.equal(await native.exists(path.join(DIR, "symlink")), true)

		await native.moveToTrash(path.join(DIR, "file"))
		assert.equal(await native.exists(path.join(DIR, "file")), false)
		assert.equal(await native.exists(path.join(DIR, "symlink")), true)

		await native.moveToTrash(path.join(DIR, "symlink"))
		assert.equal(await native.exists(path.join(DIR, "symlink")), false)

		await native.moveToTrash(DIR)
	})

	it("既存ファイルと同名での作成は FAILED エラーになる", async () => {
		if (await native.exists(path.join(TEST, "test-exist-file"))) {
			await native.moveToTrash(path.join(TEST, "test-exist-file"))
		}
		await native.createFile(path.join(TEST, "test-exist-file"))

		await assert.rejects(
			async () => await native.createFile(path.join(TEST, "test-exist-file")),
			(err) => err === ERROR.FAILED,
		)

		await assert.rejects(
			async () => await native.createDirectory(path.join(TEST, "test-exist-file")),
			(err) => err === ERROR.FAILED,
		)

		await assert.rejects(
			async () => await native.createSymlink(path.join(TEST, "test-exist-file"), TEST),
			(err) => err === ERROR.FAILED,
		)

		await native.moveToTrash(path.join(TEST, "test-exist-file"))
	})

	it("既存ディレクトリと同名での作成は FAILED エラーになる", async () => {
		if (await native.exists(path.join(TEST, "test-exist-directory"))) {
			await native.moveToTrash(path.join(TEST, "test-exist-directory"))
		}
		await native.createDirectory(path.join(TEST, "test-exist-directory"))

		await assert.rejects(
			async () => await native.createFile(path.join(TEST, "test-exist-directory")),
			(err) => err === ERROR.FAILED,
		)

		await assert.rejects(
			async () => await native.createDirectory(path.join(TEST, "test-exist-directory")),
			(err) => err === ERROR.FAILED,
		)

		await assert.rejects(
			async () => await native.createSymlink(path.join(TEST, "test-exist-directory"), TEST),
			(err) => err === ERROR.FAILED,
		)

		await native.moveToTrash(path.join(TEST, "test-exist-directory"))
	})

	it("存在しないパスに対する操作は FAILED エラーになる", async () => {
		await assert.rejects(
			async () => await native.createFile(path.join(TEST, "test-not-exist-directory", "file")),
			(err) => err === ERROR.FAILED,
		)

		await assert.rejects(
			async () => await native.createSymlink(path.join(TEST, "test-not-exist-directory", "link"), TEST),
			(err) => err === ERROR.FAILED,
		)

		await assert.rejects(
			async () => await native.moveToTrash(path.join(TEST, "test-not-exist-directory")),
			(err) => err === ERROR.FAILED,
		)

		const SRC = path.join(TEST, "test-not-exist-src")
		const DST = path.join(TEST, "test-not-exist-directory", "file")

		if (await native.exists(SRC)) {
			await native.moveToTrash(SRC)
		}
		await native.createFile(SRC)

		await assert.rejects(
			async () => await native.copy(SRC, DST),
			(err) => err === ERROR.FAILED,
		)

		await assert.rejects(
			async () => await native.move(SRC, DST),
			(err) => err === ERROR.FAILED,
		)

		assert.equal(await native.exists(SRC), true)
		await native.moveToTrash(SRC)
	})

	it("ドットを含むトラバーサルパスは INVALID_PATH エラーになる", async () => {
		if (await native.exists(path.join(TEST, "test-dot-directory"))) {
			await native.moveToTrash(path.join(TEST, "test-dot-directory"))
		}
		await native.createDirectory(path.join(TEST, "test-dot-directory"))

		for (const error_path of [".", "./", "..", "../"]) {
			await assert.rejects(
				async () => await native.createFile(TEST + `/test-dot-directory/${error_path}`),
				(err) => err === ERROR.INVALID_PATH,
			)
			await assert.rejects(
				async () => await native.createDirectory(TEST + `/test-dot-directory/${error_path}`),
				(err) => err === ERROR.INVALID_PATH,
			)
			await assert.rejects(
				async () => await native.createSymlink(TEST + `/test-dot-directory/${error_path}`, TEST),
				(err) => err === ERROR.INVALID_PATH,
			)
			await assert.rejects(
				async () => await native.moveToTrash(TEST + `/test-dot-directory/${error_path}`),
				(err) => err === ERROR.INVALID_PATH,
			)
		}

		await native.moveToTrash(path.join(TEST, "test-dot-directory"))
	})

	it("不正なパスは INVALID_PATH エラーになる", async () => {
		for (const error_path of ["", ".", "./", "..", "../"]) {
			await assert.rejects(
				async () => await native.createFile(error_path),
				(err) => err === ERROR.INVALID_PATH,
			)
			await assert.rejects(
				async () => await native.createDirectory(error_path),
				(err) => err === ERROR.INVALID_PATH,
			)
			await assert.rejects(
				async () => await native.createSymlink(error_path, TEST),
				(err) => err === ERROR.INVALID_PATH,
			)
			await assert.rejects(
				async () => await native.createSymlink(path.join(TEST, "symlink"), error_path),
				(err) => err === ERROR.INVALID_PATH,
			)
			await assert.rejects(
				async () => await native.moveToTrash(error_path),
				(err) => err === ERROR.INVALID_PATH,
			)
		}
	})

	it("NUL を含むパスは INVALID_PATH エラーになる", async () => {
		const DIR = path.join(TEST, "test-nul")
		const SUB = path.join(DIR, "sub")

		if (await native.exists(DIR)) {
			await native.moveToTrash(DIR)
		}
		await native.createDirectory(SUB)

		// NUL の手前で切れると、exists と moveToTrash は DIR、createFile は SUB/a が対象になる
		for (
			const operation of [
				() => native.exists(`${SUB}/..\0`),
				() => native.createFile(`${SUB}/a\0b`),
				() => native.moveToTrash(`${SUB}/..\0`),
			]
		) {
			await assert.rejects(
				operation,
				(err) => err === ERROR.INVALID_PATH,
			)
		}
		assert.equal(await native.exists(path.join(SUB, "a")), false)
		assert.equal(await native.exists(SUB), true)

		await native.moveToTrash(DIR)
	})

	it("ディレクトリを自身の配下へコピー・移動すると FAILED エラーになる", async () => {
		const DIR = path.join(TEST, "test-into-self")
		const SRC = path.join(DIR, "src")

		if (await native.exists(DIR)) {
			await native.moveToTrash(DIR)
		}
		await native.createDirectory(path.join(SRC, "sub"))
		await native.createFile(path.join(SRC, "file"))
		await native.createSymlink(path.join(DIR, "link"), path.join(SRC, "sub"))

		for (
			const dst of [
				path.join(SRC, "copy"),
				path.join(SRC, "sub", "copy"),
				path.join(DIR, "link", "copy"),
			]
		) {
			await assert.rejects(
				async () => await native.copy(SRC, dst),
				(err) => err === ERROR.FAILED,
			)
			assert.equal(await native.exists(dst), false)

			await assert.rejects(
				async () => await native.move(SRC, dst),
				(err) => err === ERROR.FAILED,
			)
			assert.equal(await native.exists(dst), false)
		}
		assert.equal(await native.exists(path.join(SRC, "file")), true)
		assert.equal(await native.exists(path.join(SRC, "sub")), true)

		// 名前が SRC に前方一致するだけのディレクトリは配下ではない
		await native.createDirectory(path.join(DIR, "src2"))
		await native.copy(SRC, path.join(DIR, "src2", "copy"))
		assert.equal(await native.exists(path.join(DIR, "src2", "copy", "file")), true)

		await native.moveToTrash(DIR)
	})
})
