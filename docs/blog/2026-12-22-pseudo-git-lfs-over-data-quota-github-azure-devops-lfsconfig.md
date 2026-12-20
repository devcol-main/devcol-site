---
title: "GitHub Git LFS \"Over Its Data Quota\" on a UE5 Project: Keeping Git and Pull Requests on GitHub and Moving Only the LFS Storage to Azure DevOps With .lfsconfig (Plus the HTTP 413 on Files Over 128 MB)"
description: "My UE5 repository grew to about 26 GB of LFS objects, more than twice GitHub's free Git LFS quota, and every push with new .uasset files was refused. Instead of paying or leaving GitHub, I pointed only the LFS endpoint at a free Azure DevOps repo with a committed .lfsconfig. Here are the options I compared, the three settings .lfsconfig refuses to hold, and the HTTP/1.1 switch that fixes HTTP 413 for files over 128 MB."
date: 2026-12-22
publishAt: 2026-12-22
workedOn: 2026-12-20
track: "Git LFS quota"
category: "Planning & Setup"
sidebar: "Git LFS Over Quota"
image: /blog/pseudo-lfs-quota-c.jpg
outline: deep
tags: [Debugging, Git, Git LFS, UE5]
---

# GitHub Git LFS "Over Its Data Quota" on a UE5 Project: Keeping Git and Pull Requests on GitHub and Moving Only the LFS Storage to Azure DevOps With .lfsconfig (Plus the HTTP 413 on Files Over 128 MB)

Unreal projects fill Git LFS fast. Every `.uasset` and `.umap` is an LFS object, and every saved version of it is kept. PSEUDO's repository passed GitHub's free LFS quota by more than double, and from then on any push that carried new assets was refused with an "over its data quota" error. If you hit the same wall and want to keep GitHub for code, issues and pull requests, you can move only the LFS storage: a committed `.lfsconfig` that points `remote.origin.lfsurl` at another host. I used Azure DevOps Repos, which offers Git LFS for free. Two settings can't live in `.lfsconfig` and have to be set in each clone, and files over 128 MB need git to talk HTTP/1.1 to Azure.

<figure class="theme-img">
  <img class="img-light" src="/blog/pseudo-lfs-quota-c.jpg" alt="Every .uasset version is an LFS object, so the repo outgrew GitHub's free LFS quota" loading="lazy">
  <img class="img-dark" src="/blog/pseudo-lfs-quota-c-dark.jpg" alt="Every .uasset version is an LFS object, so the repo outgrew GitHub's free LFS quota" loading="lazy">
</figure>

The repository setup from the start of the project is in [Git setup for a UE5 project before the first push](./2026-10-11-pseudo-git-setup), and the general LFS workflow is in my [Git LFS note](/study/git-lfs-for-unreal-engine-projects).

## How big it had got

At the time, the current checkout held about 20.8 GB of LFS files (23,116 files), and all versions together in `.git/lfs/objects` came to 26 GB. GitHub's free quota was about 10 GB of storage and 10 GB of bandwidth per month; the current numbers and what happens when you go over are on GitHub's [Git LFS billing page](https://docs.github.com/billing/managing-billing-for-git-large-file-storage/about-billing-for-git-large-file-storage). Per that page, over the storage quota you can still clone but only get pointer files, and you can't push new files.

`git lfs ls-files -s`, summed per folder, showed where it went:

| Folder | Size |
|---|---|
| `Content/Enemies` | 6.9 GB |
| `Content/External` (Paragon / marketplace packs) | 5.1 GB |
| `Content/Characters` | 2.2 GB |
| `Documents/Issues` (images) | 2.2 GB |
| `Content/VFX` | 1.6 GB |
| `Content/MetaHumans` | 0.7 GB |
| `Content/Audio` | 0.5 GB |

Screenshots in the project's work records took as much space as all the characters.

## What I compared

| Option | Cost | Verdict |
|---|---|---|
| Keep going over quota | 0 | Local commits work, but asset pushes fail, other clones get pointer files only, and one PC becomes the only copy |
| Pay GitHub for LFS | monthly | Not chosen while a free option exists |
| GitLab free | 0 | About 10 GB per project: the same wall |
| Bitbucket free | 0 | 1 GB of LFS |
| Perforce Helix Core (free for 5 users) | 0 + self-hosted server | The usual choice for Unreal, but it replaces the whole GitHub workflow (issues, PRs, the `gh` CLI) |
| Self-hosted server or a plain file remote | 0 | A local disk is not an off-site backup; kept as the second copy only |
| **GitHub for git + Azure DevOps for LFS** | 0 | **Chosen**: issues, PRs and `gh` don't change; only the LFS endpoint moves |
| Shrink the repo: drop marketplace packs, compress images, rewrite history | 0 | Deferred: it helps any option, but rewriting history is a big step |

## The split: git on GitHub, objects on Azure

On Azure DevOps I created a private project with one Git repo. Microsoft's [page on large files in Azure Repos](https://learn.microsoft.com/en-us/azure/devops/repos/git/manage-large-files?view=azure-devops) says Git LFS is supported and free there. The repo is used only as an LFS store; branches are never pushed to it.

The link between the two is one committed file at the repository root:

```ini
# .lfsconfig
[remote "origin"]
	lfsurl = https://<org>@dev.azure.com/<org>/<project>/_git/<repo>/info/lfs
```

Because it is committed, every clone of the GitHub repo uploads and downloads LFS objects through Azure with no extra step. The LFS pre-push hook sends new objects there by itself, and `git push` and `git pull` work as before.

I used the per-remote `remote.origin.lfsurl`, not the global `lfs.url`. With `lfs.url` set, my second remote (a full backup on a local disk) was redirected to Azure too.

Then the existing objects had to move: `git lfs push --all azure` uploads every LFS object of every local ref.

## Three settings .lfsconfig won't hold

**Lock verification.** On push, git-lfs printed a locking warning against the Azure endpoint. The usual answer is `locksverify = false`, but git-lfs refuses that key inside `.lfsconfig` as unsafe. It has to be set in each clone, scoped to the Azure LFS URL:

```bash
git config lfs.https://<org>@dev.azure.com/<org>/<project>/_git/<repo>/info/lfs.locksverify false
```

**HTTP 413 on big files.** The bulk upload sent 26,389 of 26,390 objects. The one that failed was a 147 MB MetaHuman asset, refused with HTTP 413. Over HTTP/2, Azure DevOps refuses LFS uploads above about 128 MB; this is a known limit discussed in the git-lfs issue tracker (issues #4211 and #4655). Forcing HTTP/1.1 for Azure only makes git use a chunked upload, and the file goes through:

```bash
git config http.https://dev.azure.com/.version HTTP/1.1
```

`.lfsconfig` can't carry `http.*` keys either, so this is also a per-clone setting.

**"Dubious ownership" on the backup disk.** The backup remote sits on an exFAT drive, which has no file ownership, and git refused to use the repo there. Adding that one folder with `git config --global --add safe.directory <path>` fixed it. I added only that folder.

## Signing in

The Git Credential Manager's browser sign-in to Azure failed with "The browser based authentication dialog failed to complete". A Personal Access Token with the scope Code: Read & write, typed into the password prompt, works and is stored in the system credential manager. It expires after a year. When pushes start asking for a password again, create a new token and paste it at the next prompt.

## Checking it worked

- `git lfs env` shows the `Endpoint` for origin pointing at Azure, and the backup remote's endpoint pointing at the local disk.
- A fresh clone from GitHub into a scratch folder, then `git lfs pull`, downloads real files from Azure. Check the file sizes, or open one and make sure it isn't the three-line pointer text.

## If your Unreal repo is heading the same way

- Measure before it hurts: `git lfs ls-files -s` summed per folder shows which folders to deal with.
- Marketplace packs can be downloaded again, so keep them out of git where you can. Store screenshots as compressed JPG rather than PNG.
- To move only the storage, commit an `.lfsconfig` with `remote.origin.lfsurl`, then `git lfs push --all <new remote>`.
- In every clone that pushes to Azure, set the `locksverify` and `http.version HTTP/1.1` keys above. Nothing in the repository can do it for you.
- Keep a second full copy (`git push backup --all`, then `git lfs push --all backup`) somewhere other than the host.
- Put the token's expiry date somewhere you will see it.
