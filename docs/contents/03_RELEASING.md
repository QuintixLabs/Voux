# Releasing

This page is for maintainers. If you're contributing, you don't need any of this.

## How it works

| Branch | For |
|---|---|
| `dev` | Work in progress, tested online first |
| `master` | Finished work |

Pushing to either one doesn't make a release. But people who run Voux from source get whatever is on `master` when they `git pull`, so only put things there that work.

`dev` is public too, so don't commit anything private to it.

A release only starts when the version in `package.json` changes on `master`. The **Release** workflow (`.github/workflows/release.yml`) then:

1. Makes a **draft** release, with notes built from the commits.
2. Builds the Docker image for `amd64` and `arm64` and pushes it as that version, like `v2.5.0`.

People on `latest` get nothing yet. When you click **Publish release**, GitHub creates the tag and the workflow points `latest` at that image. It isn't built again, so this is quick.

Never make a version tag by hand. Publishing a release creates it.

## Working on dev

Do all your work on `dev`, docs changes too. Never commit straight to `master`.

```sh
git switch dev
git add -A
git commit -m "fix: the thing"
git push origin dev
```

To test it online, run the `dev` branch on another PC or server:

```sh
git clone -b dev https://github.com/QuintixLabs/Voux.git voux-dev
cd voux-dev
npm install
npm run dev
```

After that, `git pull` there is enough. Run `npm install` again when `package.json` changed.

## Moving dev to master

When it works, make `master` the same as `dev`:

```sh
git push origin dev:master
```

If Git answers **rejected (non-fast-forward)**, `master` has a commit that `dev` doesn't, for example a pull request that was merged there. Nothing was changed. Bring it into `dev` first, then push again:

```sh
git switch dev
git pull
git fetch origin
git merge origin/master -m "chore: merge master into dev"
git push origin dev
git push origin dev:master
```

Never use `--force` here: it would throw away whatever is only on `master`.

## Before a release

Run the checks and try the built version, not only `npm run dev`:

```sh
npm run lint
npm run build
npm start
```

If you changed the `Dockerfile` or the packages, try the image too:

```sh
docker build -t voux-test .
docker run --rm -p 8787:8787 voux-test
```

## Publishing a release

1. Make sure you have the latest `dev` and nothing left to commit:

   ```sh
   git switch dev
   git pull
   git status
   ```

2. Set the new version, with no `v`. This changes `package.json` and `package-lock.json`:

   ```sh
   npm version 2.5.0 --no-git-tag-version
   ```

3. Commit it, then make `master` the same as `dev`. Keep this message as it is, the notes leave it out:

   ```sh
   git add package.json package-lock.json
   git commit -m "bump version to 2.5.0"
   git push origin dev
   git push origin dev:master
   ```

4. Open **Actions** on GitHub and wait for **Release** to finish.
5. Try the image if you want to, before anyone else gets it:

   ```sh
   docker run --rm -p 8787:8787 ghcr.io/quintixlabs/voux:v2.5.0
   ```

6. Open **Releases** and edit the draft called `v2.5.0`. Remove what doesn't matter to users. If they have to do something after updating, like change a setting, put that at the top.
7. Click **Publish release**.

Then check it: update your own instance and make sure it shows the new version in the footer.

```sh
docker compose pull
docker compose up -d
```

See [Committing](/docs/contents/02_COMMITTING.md) for how to write commit messages: every commit appears in the release notes.

## The image names

| Name | For |
|---|---|
| `ghcr.io/quintixlabs/voux` | The one to use |
| `ghcr.io/quintixlabs/voux/voux` | The old one, for people who didn't switch yet |

Both get the same image from one build. To stop updating the old one, make `OLD_IMAGE` in `release.yml` `""`.

The first time an image is pushed under a new name, GitHub may make the package private, and then nobody can pull it. Open the package on the QuintixLabs **Packages** page, then **Package settings**, and change the visibility to **Public**. Do this before you click **Publish release**. It's only needed once.

## If the workflow fails

Open the failed run in **Actions** to see why. `latest` didn't change, so nothing reached users.

- **GitHub or the network had a problem:** click **Re-run jobs**.
- **Something in the code is broken:** commit the fix on `dev`, move it to `master`, then open **Actions**, then **Release**, and click **Run workflow**. It builds the same version again and keeps the notes you edited.
- **It failed after you clicked Publish release:** the image was probably still building. Wait for it to finish, then click **Re-run jobs** on the failed run.

## Published releases

Never move or delete a tag that was already released. If a release is broken, fix it and publish a new version.

Publishing always moves `latest`, so don't release a fix for an older version: everyone on `latest` would go back to it. Put the fix on `dev` and release it as a new version.

## Version numbers

- **Bug fixes:** `2.4.0` to `2.4.1`
- **New features:** `2.4.1` to `2.5.0`
- **Big changes that break things for users:** `2.5.0` to `3.0.0`
