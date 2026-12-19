# Move to a new host or domain

Nothing needs patching. Generate, build for the new address, upload, unpack.

1. Generate the project in a Codespace: `bash scaffold-storeway-hostafrica-mariadb-npm.sh storeway && cd storeway`
2. Write the new `.env`: `bash tools/deploy/make-env.sh https://NEW-DOMAIN DBUSER DBPASSWORD DBNAME`. Paste the output into `.env` on the server.
3. Build and package for the new address: `PUBLIC_URL=https://NEW-DOMAIN npm run package:hosting`. The domain is built into the apps, so this step is required for every new domain.
4. Upload `../storeway-deploy.tar.gz` to the new server and unpack it into the `storeway` folder (the archive never contains `.env`).
5. Create the tables once on an empty database: import `storeway-database.sql` (from the unpacked folder) in phpMyAdmin or with the `mysql` command.
6. Restart the Node.js app. Check `https://NEW-DOMAIN/api/v1/health`.

The hero video is uploaded at `https://NEW-DOMAIN/media/upload` with the `HERO_UPLOAD_TOKEN` from `.env`. Uploads, your logo (`logo.png`) and any other media live in the `media` folder next to the app, which is never packaged, so copy it to the new host to keep them.

Page content and the theme setting live in the `data` folder on the server. Copy `data/pages.json` and `data/site-settings.json` to keep your edits.

If the site cannot read its own pages through the public address on a host, set `API_INTERNAL_URL=http://127.0.0.1:43100/v1` in `.env`.
