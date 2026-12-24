// node --import tsx --test pkg/native/test/test_operation.mts

import assert from "node:assert/strict"
import fs from "node:fs/promises"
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

	it("createFile は既存ファイル内容を破壊せず、並列作成や壊れたシンボリックリンクでも排他的に失敗する", async () => {
		const DIR = path.join(TEST, "test-create-file-excl")

		if (await native.exists(DIR)) {
			await native.moveToTrash(DIR)
		}
		await native.createDirectory(DIR)

		// 内容のある既存ファイルへの createFile が失敗し、内容が維持されること
		const EXISTING = path.join(DIR, "existing")
		await fs.writeFile(EXISTING, "keep-content")
		await assert.rejects(
			async () => await native.createFile(EXISTING),
			(err) => err === ERROR.FAILED,
		)
		assert.equal(await fs.readFile(EXISTING, "utf8"), "keep-content")

		// 同一パスへの並列 createFile で 1 件のみ成功し、残りは FAILED になること
		const RACE = path.join(DIR, "race")
		const results = await Promise.allSettled(
			Array.from({ length: 16 }, () => native.createFile(RACE)),
		)
		const fulfilled = results.filter((r) => r.status === "fulfilled")
		const rejected = results.filter((r) => r.status === "rejected")
		assert.equal(fulfilled.length, 1)
		assert.equal(rejected.length, 15)
		for (const r of rejected) {
			assert.equal(r.reason, ERROR.FAILED)
		}

		// 壊れたシンボリックリンクと同名での createFile は FAILED になること
		const TARGET = path.join(DIR, "target")
		const DANGLING = path.join(DIR, "dangling")
		await native.createFile(TARGET)
		await native.createSymlink(DANGLING, TARGET)
		await native.moveToTrash(TARGET)
		await assert.rejects(
			async () => await native.createFile(DANGLING),
			(err) => err === ERROR.FAILED,
		)

		await native.moveToTrash(DIR)
	})

	it("ディレクトリリンクを指すシンボリックリンクをディレクトリとして辿れる", async () => {
		const DIR = path.join(TEST, "test-symlink-dir-link")
		const TARGET = path.join(DIR, "target")
		const CHILD = path.join(TARGET, "child")
		const LINK1 = path.join(DIR, "link1")
		const LINK2 = path.join(DIR, "link2")

		if (await native.exists(DIR)) {
			await native.moveToTrash(DIR)
		}
		await native.createDirectory(TARGET)
		await native.createFile(CHILD)
		await native.createSymlink(LINK1, TARGET)
		await native.createSymlink(LINK2, LINK1)

		assert.equal(await native.exists(path.join(LINK2, "child")), true)
		const d = await native.getDirectory(LINK2)
		assert.equal(d.e, 0)
		assert.equal(d.list.length, 1)
		assert.equal(d.list[0].rltv, path.join(LINK2, "child"))

		await native.moveToTrash(DIR)
	})
})
