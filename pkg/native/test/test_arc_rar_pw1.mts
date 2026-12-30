// node --import tsx --test pkg/native/test/test_arc_rar_pw1.mts

import assert from "node:assert/strict"
import path from "node:path/posix"
import { Writable } from "node:stream"
import { pipeline } from "node:stream/promises"
import { describe, it } from "node:test"

import * as native from "@eyna/native/lib/browser.ts"

import { ERROR, readStream } from "./_util.mts"

describe("archive (rar pw1)", () => {
	const RAR = path.join(import.meta.dirname ?? __dirname, "fixtures", "test_pw1.rar")

	it("getArchive で暗号化エントリの一覧と属性を取得できる", async () => {
		const arc = await native.getArchive(RAR, "", 10)

		assert.equal(arc.s, 35n)
		assert.equal(arc.d, 5)
		assert.equal(arc.f, 4)
		assert.equal(arc.e, 0)

		assert.equal(arc.henc, false)
		assert.equal(arc.list.length, 9)

		assert.equal(arc.list[0].file_type, 1)
		assert.equal(arc.list[0].full, "dir")
		assert.equal(arc.list[0].link_type, 0)
		assert.equal(arc.list[0].link, null)
		assert.equal(arc.list[0].size, 0n)
		assert.equal(arc.list[0].ctime, 0n)
		assert.equal(arc.list[0].mtime, 1735689600_000000000n)
		assert.equal(arc.list[0].x?.opt, native.Opt.READONLY | native.Opt.ENTRY)

		assert.equal(arc.list[1].file_type, 1)
		assert.equal(arc.list[1].full, "dir/dir")
		assert.equal(arc.list[1].link_type, 0)
		assert.equal(arc.list[1].link, null)
		assert.equal(arc.list[1].size, 0n)
		assert.equal(arc.list[1].ctime, 0n)
		assert.equal(arc.list[1].mtime, 1735689600_000000000n)
		assert.equal(arc.list[1].x?.opt, native.Opt.READONLY | native.Opt.ENTRY)

		assert.equal(arc.list[2].file_type, 1)
		assert.equal(arc.list[2].full, "dir/dir/dir")
		assert.equal(arc.list[2].link_type, 0)
		assert.equal(arc.list[2].link, null)
		assert.equal(arc.list[2].size, 0n)
		assert.equal(arc.list[2].ctime, 0n)
		assert.equal(arc.list[2].mtime, 1735689600_000000000n)
		assert.equal(arc.list[2].x?.opt, native.Opt.READONLY | native.Opt.ENTRY)

		assert.equal(arc.list[3].file_type, 1)
		assert.equal(arc.list[3].full, "dir/dir/dir/dir")
		assert.equal(arc.list[3].link_type, 0)
		assert.equal(arc.list[3].link, null)
		assert.equal(arc.list[3].size, 0n)
		assert.equal(arc.list[3].ctime, 0n)
		assert.equal(arc.list[3].mtime, 1735689600_000000000n)
		assert.equal(arc.list[3].x?.opt, native.Opt.READONLY | native.Opt.ENTRY)

		assert.equal(arc.list[4].file_type, 1)
		assert.equal(arc.list[4].full, "dir/dir/dir/dir/dir")
		assert.equal(arc.list[4].link_type, 0)
		assert.equal(arc.list[4].link, null)
		assert.equal(arc.list[4].size, 0n)
		assert.equal(arc.list[4].ctime, 0n)
		assert.equal(arc.list[4].mtime, 1735689600_000000000n)
		assert.equal(arc.list[4].x?.opt, native.Opt.READONLY | native.Opt.ENTRY)

		assert.equal(arc.list[5].file_type, 3)
		assert.equal(arc.list[5].full, "dir/file.txt")
		assert.equal(arc.list[5].link_type, 0)
		assert.equal(arc.list[5].link, null)
		assert.equal(arc.list[5].size, 12n)
		assert.equal(arc.list[5].ctime, 0n)
		assert.equal(arc.list[5].mtime, 1735689600_000000000n)
		assert.equal(arc.list[5].x?.opt, native.Opt.READONLY | native.Opt.ENTRY | native.Opt.ENCRYPTED)

		assert.equal(arc.list[6].file_type, 3)
		assert.equal(arc.list[6].full, "file.txt")
		assert.equal(arc.list[6].link_type, 0)
		assert.equal(arc.list[6].link, null)
		assert.equal(arc.list[6].size, 8n)
		assert.equal(arc.list[6].ctime, 0n)
		assert.equal(arc.list[6].mtime, 1735689600_000000000n)
		assert.equal(arc.list[6].x?.opt, native.Opt.READONLY | native.Opt.ENTRY | native.Opt.ENCRYPTED)

		assert.equal(arc.list[7].file_type, 3)
		assert.equal(arc.list[7].full, "🍋")
		assert.equal(arc.list[7].link_type, 0)
		assert.equal(arc.list[7].link, null)
		assert.equal(arc.list[7].size, 4n)
		assert.equal(arc.list[7].ctime, 0n)
		assert.equal(arc.list[7].mtime, 1735689600_000000000n)
		assert.equal(arc.list[7].x?.opt, native.Opt.READONLY | native.Opt.ENTRY | native.Opt.ENCRYPTED)

		assert.equal(arc.list[8].file_type, 3)
		assert.equal(arc.list[8].full, "🍋‍🟩")
		assert.equal(arc.list[8].link_type, 0)
		assert.equal(arc.list[8].link, null)
		assert.equal(arc.list[8].size, 11n)
		assert.equal(arc.list[8].ctime, 0n)
		assert.equal(arc.list[8].mtime, 1735689600_000000000n)
		assert.equal(arc.list[8].x?.opt, native.Opt.READONLY | native.Opt.ENTRY | native.Opt.ENCRYPTED)
	})

	it("暗号化ファイルエントリの読み込みは FAILED エラーになる", async () => {
		const arc = await native.getArchive(RAR, "", 10)
		for (const ent of arc.list.filter((e) => e.file_type === 3)) {
			const entry = await native.getArchiveEntry(RAR, ent.full)
			assert.equal(entry.size, ent.size)
			await assert.rejects(
				async () => await readStream(entry.reader),
				(err) => err === ERROR.FAILED,
			)
		}

		// on("error") / on("data") で購読してもエラーを捕捉できること
		{
			const entry = await native.getArchiveEntry(RAR, "file.txt")
			await assert.rejects(
				async () =>
					await new Promise<void>((resolve, reject) => {
						entry.reader.on("error", reject)
						entry.reader.on("data", () => {})
						entry.reader.on("end", resolve)
					}),
				(err) => err === ERROR.FAILED,
			)
		}

		// stream.pipeline でもエラーを捕捉できること
		{
			const entry = await native.getArchiveEntry(RAR, "file.txt")
			await assert.rejects(
				async () =>
					await pipeline(
						entry.reader,
						new Writable({
							write(_chunk, _encoding, cb) {
								cb()
							},
						}),
					),
				(err) => err === ERROR.FAILED,
			)
		}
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
