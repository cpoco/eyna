// node --import tsx --test pkg/native/test/test_git.mts

import assert from "node:assert/strict"
import child_process from "node:child_process"
import fs from "node:fs/promises"
import path from "node:path/posix"
import { before, describe, it } from "node:test"

import * as native from "@eyna/native/lib/browser.ts"

import { ERROR, TEST } from "./_util.mts"

const git = (cwd: string, ...args: string[]) => {
	child_process.execFileSync(
		"git",
		[
			"-c",
			"user.name=eyna",
			"-c",
			"user.email=eyna@example.com",
			"-c",
			"commit.gpgsign=false",
			"-c",
			"protocol.file.allow=always",
			...args,
		],
		{ cwd, stdio: "pipe" },
	)
}

const has = (flags: number, flag: number) => (flags & flag) !== 0

describe("getGit", () => {
	const SRC = path.join(TEST, "git_src")
	const DIR = path.join(TEST, "git")

	before(async () => {
		await fs.rm(SRC, { recursive: true, force: true })
		await fs.rm(DIR, { recursive: true, force: true })

		await native.createDirectory(SRC)
		await native.createFile(path.join(SRC, "readme.txt"))
		git(SRC, "init", "-q")
		git(SRC, "add", "-A")
		git(SRC, "commit", "-q", "-m", "init")

		await native.createDirectory(DIR)
		await native.createDirectory(path.join(DIR, "sub"))
		await fs.writeFile(path.join(DIR, ".gitignore"), "ignored.txt\nignored_dir/\n")
		await fs.writeFile(path.join(DIR, "tracked.txt"), "a")
		await fs.writeFile(path.join(DIR, "modified.txt"), "a")
		await fs.writeFile(path.join(DIR, "sub", "inner.txt"), "a")
		git(DIR, "init", "-q")
		git(DIR, "submodule", "add", "-q", SRC, "sub_module")
		git(DIR, "add", "-A")
		git(DIR, "commit", "-q", "-m", "init")

		await fs.writeFile(path.join(DIR, "modified.txt"), "b")
		await fs.writeFile(path.join(DIR, "staged_new.txt"), "a")
		git(DIR, "add", "staged_new.txt")
		await fs.writeFile(path.join(DIR, "untracked.txt"), "a")
		await fs.writeFile(path.join(DIR, "ignored.txt"), "a")
		await native.createDirectory(path.join(DIR, "ignored_dir"))
		await fs.writeFile(path.join(DIR, "ignored_dir", "child.txt"), "a")
		await native.createDirectory(path.join(DIR, "new_dir"))
		await fs.writeFile(path.join(DIR, "new_dir", "child.txt"), "a")
		await native.createDirectory(path.join(DIR, "empty_dir"))
	})

	it("getDirectory の結果には git プロパティが含まれない", async () => {
		const d = await native.getDirectory(DIR, "", native.Sort.DepthFirst, 0)
		assert(!("git" in d))
		for (const item of d.list) {
			assert(!("git" in item))
		}
	})

	it("depth=0 でリポジトリ直下の各種 Git ステータスを取得できる", async () => {
		const info = await native.getGit(DIR)
		assert.equal(info.wdir, DIR)
		assert(info.brch.startsWith("refs/heads/"))
		const g = info.status
		assert.equal(g[path.join(DIR, "tracked.txt")], 0)
		assert.equal(g[path.join(DIR, ".gitignore")], 0)
		assert.equal(g[path.join(DIR, "sub")], 0)
		assert(has(g[path.join(DIR, "modified.txt")]!, native.Git.WT_MODIFIED))
		assert(has(g[path.join(DIR, "staged_new.txt")]!, native.Git.IX_NEW))
		assert(has(g[path.join(DIR, "untracked.txt")]!, native.Git.WT_NEW))
		assert(has(g[path.join(DIR, "new_dir")]!, native.Git.WT_NEW))
		assert(has(g[path.join(DIR, "ignored.txt")]!, native.Git.IGNORED))
		assert(has(g[path.join(DIR, "ignored_dir")]!, native.Git.IGNORED))
		assert(has(g[path.join(DIR, "empty_dir")]!, native.Git.PHANTOM))
		assert(has(g[path.join(DIR, "sub_module")]!, native.Git.SUBMODULE))
		assert.equal(g[path.join(DIR, ".git")], native.Git.INTERNAL)
		assert.equal(g[path.join(DIR, "sub", "inner.txt")], undefined)
	})

	it("depth=1 でサブディレクトリ配下のステータスも取得できる", async () => {
		const g = (await native.getGit(DIR, "", 1)).status
		assert.equal(g[path.join(DIR, "sub", "inner.txt")], 0)
		assert(has(g[path.join(DIR, "new_dir", "child.txt")]!, native.Git.WT_NEW))
		assert(has(g[path.join(DIR, "ignored_dir", "child.txt")]!, native.Git.IGNORED))
		assert(has(g[path.join(DIR, ".git", "HEAD")]!, native.Git.INTERNAL))
		assert.equal(g[path.join(DIR, "sub_module", "readme.txt")], 0)
	})

	it("regexp 指定で対象エントリを絞り込める", async () => {
		const g = (await native.getGit(DIR, "", 1, /\.txt$/)).status
		assert.equal(g[path.join(DIR, "sub", "inner.txt")], 0)
		assert.equal(g[path.join(DIR, "sub")], undefined)
		assert.equal(g[path.join(DIR, ".git")], undefined)
	})

	it("getDirectory のエントリ一覧と status のキーが一致する", async () => {
		for (const base of ["", DIR]) {
			const d = await native.getDirectory(DIR, base, native.Sort.DepthFirst, 1)
			const g = (await native.getGit(DIR, base, 1)).status
			assert.deepEqual(Object.keys(g).sort(), d.list.map((v) => v.rltv).sort())
		}
	})

	it("base 指定時は相対パスをキーにステータスを取得できる", async () => {
		const g = (await native.getGit(DIR, DIR, 0)).status
		assert.equal(g["tracked.txt"], 0)
		assert(has(g["modified.txt"]!, native.Git.WT_MODIFIED))
	})

	it("サブディレクトリ・ignored ディレクトリ・.git ディレクトリを直接指定できる", async () => {
		{
			const g = (await native.getGit(path.join(DIR, "sub"), "", 0)).status
			assert.deepEqual(Object.keys(g), [path.join(DIR, "sub", "inner.txt")])
			assert.equal(g[path.join(DIR, "sub", "inner.txt")], 0)
		}

		{
			const g = (await native.getGit(path.join(DIR, "ignored_dir"), "", 0)).status
			assert(has(g[path.join(DIR, "ignored_dir", "child.txt")]!, native.Git.IGNORED))
		}

		{
			const g = (await native.getGit(path.join(DIR, ".git"), "", 0)).status
			assert(0 < Object.keys(g).length)
			for (const v of Object.values(g)) {
				assert.equal(v, native.Git.INTERNAL)
			}
		}
	})

	it("非 ASCII パスのリポジトリでもステータスを取得できる", async () => {
		const UTF8_DIR = path.join(TEST, "git_日本語")
		await fs.rm(UTF8_DIR, { recursive: true, force: true })
		try {
			await native.createDirectory(UTF8_DIR)
			await fs.writeFile(path.join(UTF8_DIR, "tracked.txt"), "a")
			git(UTF8_DIR, "init", "-q")
			git(UTF8_DIR, "add", "-A")
			git(UTF8_DIR, "commit", "-q", "-m", "init")
			await fs.writeFile(path.join(UTF8_DIR, "tracked.txt"), "b")

			const info = await native.getGit(UTF8_DIR, UTF8_DIR, 0)
			assert.equal(info.wdir, UTF8_DIR)
			assert(info.brch.startsWith("refs/heads/"))
			assert(has(info.status["tracked.txt"]!, native.Git.WT_MODIFIED))
		}
		finally {
			await fs.rm(UTF8_DIR, { recursive: true, force: true })
		}
	})

	it("Git 管理外のディレクトリでは空の情報を返す", async () => {
		const info = await native.getGit(TEST)
		assert.equal(info.wdir, "")
		assert.equal(info.brch, "")
		assert.deepEqual(Object.keys(info.status), [])
	})

	it("不正なパス・不正な depth はエラーになる", async () => {
		for (const error_path of ["", ".", "./", "..", "../"]) {
			await assert.rejects(
				async () => await native.getGit(error_path),
				(err) => err === ERROR.INVALID_PATH,
			)
		}
		await assert.rejects(
			async () => await native.getGit(DIR, "", 101),
			(err) => err === ERROR.INVALID_ARGUMENT,
		)
	})

	it("git mv・通常 mv は RENAMED ではなく NEW と DELETED で判定される", async () => {
		const RENAME_DIR = path.join(TEST, "git_rename")
		await fs.rm(RENAME_DIR, { recursive: true, force: true })
		try {
			await native.createDirectory(path.join(RENAME_DIR, "ix_dir"))
			await native.createDirectory(path.join(RENAME_DIR, "wt_dir"))
			await fs.writeFile(path.join(RENAME_DIR, "ix_dir", "a.txt"), "same content for rename detection\n")
			await fs.writeFile(path.join(RENAME_DIR, "wt_dir", "a.txt"), "same content for rename detection\n")
			git(RENAME_DIR, "init", "-q")
			git(RENAME_DIR, "add", "-A")
			git(RENAME_DIR, "commit", "-q", "-m", "init")

			git(RENAME_DIR, "mv", "ix_dir/a.txt", "ix_dir/b.txt")
			await fs.rename(path.join(RENAME_DIR, "wt_dir", "a.txt"), path.join(RENAME_DIR, "wt_dir", "b.txt"))

			const g = (await native.getGit(RENAME_DIR, RENAME_DIR, 1)).status
			const GIT_STATUS_INDEX_RENAMED = 1 << 3
			const GIT_STATUS_WORKDIR_RENAMED = 1 << 11

			assert(has(g["ix_dir/b.txt"]!, native.Git.IX_NEW))
			assert(!has(g["ix_dir/b.txt"]!, GIT_STATUS_INDEX_RENAMED))
			assert(has(g["ix_dir"]!, native.Git.IX_NEW))
			assert(has(g["ix_dir"]!, native.Git.IX_DELETED))
			assert(!has(g["ix_dir"]!, GIT_STATUS_INDEX_RENAMED))

			assert(has(g["wt_dir/b.txt"]!, native.Git.WT_NEW))
			assert(!has(g["wt_dir/b.txt"]!, GIT_STATUS_WORKDIR_RENAMED))
			assert(has(g["wt_dir"]!, native.Git.WT_NEW))
			assert(has(g["wt_dir"]!, native.Git.WT_DELETED))
			assert(!has(g["wt_dir"]!, GIT_STATUS_WORKDIR_RENAMED))
		}
		finally {
			await fs.rm(RENAME_DIR, { recursive: true, force: true })
		}
	})

	it("IX_MODIFIED の判定と親ディレクトリへのステータス伝播・IGNORED 除外が正しく動作する", async () => {
		const PROP_DIR = path.join(TEST, "git_propagate")
		await fs.rm(PROP_DIR, { recursive: true, force: true })
		try {
			await native.createDirectory(path.join(PROP_DIR, "mod_dir"))
			await native.createDirectory(path.join(PROP_DIR, "ign_dir"))
			await fs.writeFile(path.join(PROP_DIR, ".gitignore"), "ign_dir/ignored.txt\n")
			await fs.writeFile(path.join(PROP_DIR, "mod_dir", "a.txt"), "a")
			await fs.writeFile(path.join(PROP_DIR, "ign_dir", "tracked.txt"), "a")
			git(PROP_DIR, "init", "-q")
			git(PROP_DIR, "add", "-A")
			git(PROP_DIR, "commit", "-q", "-m", "init")

			await fs.writeFile(path.join(PROP_DIR, "mod_dir", "a.txt"), "b")
			git(PROP_DIR, "add", "mod_dir/a.txt")
			await fs.writeFile(path.join(PROP_DIR, "ign_dir", "ignored.txt"), "a")

			const g = (await native.getGit(PROP_DIR, PROP_DIR, 1)).status
			assert(has(g["mod_dir/a.txt"]!, native.Git.IX_MODIFIED))
			assert(has(g["mod_dir"]!, native.Git.IX_MODIFIED))
			assert(has(g["ign_dir/ignored.txt"]!, native.Git.IGNORED))
			assert.equal(g["ign_dir"], 0)
		}
		finally {
			await fs.rm(PROP_DIR, { recursive: true, force: true })
		}
	})

	it("マージ競合時に CONFLICTED が判定される", async () => {
		const CONFLICT_DIR = path.join(TEST, "git_conflict")
		await fs.rm(CONFLICT_DIR, { recursive: true, force: true })
		try {
			await native.createDirectory(CONFLICT_DIR)
			await fs.writeFile(path.join(CONFLICT_DIR, "conflict.txt"), "base\n")
			git(CONFLICT_DIR, "init", "-q")
			git(CONFLICT_DIR, "add", "-A")
			git(CONFLICT_DIR, "commit", "-q", "-m", "init")

			git(CONFLICT_DIR, "checkout", "-q", "-b", "other")
			await fs.writeFile(path.join(CONFLICT_DIR, "conflict.txt"), "other\n")
			git(CONFLICT_DIR, "add", "conflict.txt")
			git(CONFLICT_DIR, "commit", "-q", "-m", "other")

			git(CONFLICT_DIR, "checkout", "-q", "-")
			await fs.writeFile(path.join(CONFLICT_DIR, "conflict.txt"), "main\n")
			git(CONFLICT_DIR, "add", "conflict.txt")
			git(CONFLICT_DIR, "commit", "-q", "-m", "main")

			try {
				git(CONFLICT_DIR, "merge", "other")
			}
			catch {
				// 競合による非ゼロ終了は想定通り
			}

			const g = (await native.getGit(CONFLICT_DIR, CONFLICT_DIR, 0)).status
			assert(has(g["conflict.txt"]!, native.Git.CONFLICTED))
		}
		finally {
			await fs.rm(CONFLICT_DIR, { recursive: true, force: true })
		}
	})

	it("初期コミット前（unborn branch）でも brch とステータスを取得できる", async () => {
		const UNBORN_DIR = path.join(TEST, "git_unborn")
		await fs.rm(UNBORN_DIR, { recursive: true, force: true })
		try {
			await native.createDirectory(UNBORN_DIR)
			git(UNBORN_DIR, "init", "-q")
			await fs.writeFile(path.join(UNBORN_DIR, "untracked.txt"), "a")

			const info = await native.getGit(UNBORN_DIR, UNBORN_DIR, 0)
			assert.equal(info.wdir, UNBORN_DIR)
			assert(info.brch.startsWith("refs/heads/"))
			assert(has(info.status["untracked.txt"]!, native.Git.WT_NEW))
		}
		finally {
			await fs.rm(UNBORN_DIR, { recursive: true, force: true })
		}
	})

	it("std::regex 非対応の正規表現は INVALID_ARGUMENT エラーになる", async () => {
		await assert.rejects(
			async () => await native.getGit(DIR, "", 1, /(?<name>a)/),
			(err) => err === ERROR.INVALID_ARGUMENT,
		)
	})
})
