# Instagram Stats

a local web app to turn your instagram export zip into a stats dashboard.

## usage
- download your instagram information as a zip
- open the site in your browser
- upload the whole zip file
- view followers, dms, activity, algorithm, and security stats
- filter dm rankings by everything / i sent / sent me

## privacy
- parsing happens in your browser
- no server upload
- no personal export data is included in this repo
- raw instagram export folders and zip files are gitignored

## dev
```bash
npm run dev
```

`npm run build` builds the static site to `dist/`.

built with svelte, vite, tailwind v4, and jszip.
