# Heritage Tree (preview)

A private, collaborative family history platform: a Next.js application with a CMS back office, built on [Gramps Web](https://www.grampsweb.org/) as the genealogy engine.

This is a preview for local evaluation. It is **not** a production release, and every person, family and document in it is fictional.

**[Try the interactive preview](https://kinggomzy.github.io/heritage-tree-preview/)** — the family tree, relative finder, person profiles and lineage directory, running in your browser with no setup. It holds 30 fictional families with almost 16,000 interlinked people, each with a filled-in profile. Edits and likes are not saved.

![Home page](screenshots/home.png)

| Tree workspace | People |
| --- | --- |
| ![Tree workspace](screenshots/workspace.png) | ![People list](screenshots/people.png) |

## Run it

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/), Node.js 22 or newer, and free ports 3000 and 5000. The first run downloads and builds images, so it takes several minutes.

```powershell
git clone https://github.com/Kinggomzy/heritage-tree-preview.git
cd heritage-tree-preview
powershell -ExecutionPolicy Bypass -File start-demo.ps1
```

Then open <http://localhost:3000/sign-in> and sign in as `owner@demo.genealogy.invalid`. The script generates a password on your machine and writes it, with the other demo accounts, to `apps/platform/.cache/demo/login-details.md`. The back office is at <http://localhost:3000/admin>.

To remove the demo and its data: `docker compose down -v`.

The development settings use placeholder database passwords and a development server. Do not expose this setup to a network you do not trust.

## What is included

- A profile page for each person: life events, family, photos with likes, and faith and lineage details, with privacy controls
- A lineage directory that filters by religion, community, gotra, hometown and more
- Family trees, people, families, events, places, sources, citations and media
- A visual family tree, fan chart and relationship views
- A relative finder: maternal or paternal side, generation, exact relationship and more
- GEDCOM import with preview, and export
- Roles, invitations, private records, change history, backups
- Plans, CMS-driven website pages and a lightweight CRM

## Known limitations

- Very large trees (above about 5,000 people) load slowly.
- Billing is manual; no payment provider is connected.
- Emails are printed to the application log instead of being sent.

## Licence

No licence is granted yet: the code is published for viewing and evaluation. Third-party components keep their own licences.
