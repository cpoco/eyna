// node --import tsx --test pkg/native/test/test_arc_rar_pw2.mts

import assert from "node:assert/strict"
import path from "node:path/posix"
import { describe, it } from "node:test"

import * as native from "@eyna/native/lib/browser.ts"

import { ERROR } from "./_util.mts"

describe("archive (rar pw2)", () => {
	const RAR = path.join(import.meta.dirname ?? __dirname, "fixtures", "test_pw2.rar")

	it("ヘッダ暗号化アーカイブは henc=true かつ空の一覧を返す", async () => {
		const arc = await native.getArchive(RAR, "", 10)

		assert.equal(arc.s, 0n)
		assert.equal(arc.d, 0)
		assert.equal(arc.f, 0)
		assert.equal(arc.e, 0)

		assert.equal(arc.henc, true)
		assert.equal(arc.list.length, 0)
	})

	it("存在しないエントリ・アーカイブ・不正なパスはエラーになる", async () => {
		await assert.rejects(
			async () => await native.getArchiveEntry(RAR, "not-found.txt"),
			(err) => err === ERROR.FAILED,
		)
		await assert.rejects(
			async () => await native.getArchiveEntry(RAR + ".not-found", "file.txt"),
			(err) => err === ERROR.FAILED,
		)

		for (const error_path of ["", ".", "./", "..", "../"]) {
			await assert.rejects(
				async () => await native.getArchive(error_path, ""),
				(err) => err === ERROR.INVALID_PATH,
			)
		}

		for (const error_path of [".", "./", "..", "../"]) {
			await assert.rejects(
				async () => await native.getArchive(RAR, error_path),
				(err) => err === ERROR.INVALID_T_PATH,
			)
			await assert.rejects(
				async () => await native.getArchiveEntry(RAR, error_path),
				(err) => err === ERROR.INVALID_T_PATH,
			)
		}
	})
})
