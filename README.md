![Example](./example.png)

# SONUS

Sonus is my attempt at an offline-supporting Spotify clone with YouTube video backing. It's basically YouTube music but offline, free, and looks more like Spotify.

## Development

- NodeJS/NPM ([Install](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm))

## Disclaimer

The project is currently in a broken state, and does not actually allow for proper YT→MP3 downloading. All songs go in `./assets/songs/` with the YouTube video ID and then `.mp3`. For example, `dQw4w9WgXcQ.mp3`.

The JSON files and MP3 files are not included in this repository for my personal, privacy reasons. As such, you may have to make your own for this to work. Here is the schema:

```json
// ./data/songs.json
{
  "<YT VIDEO ID>": {
    "name": "Song Name",
    "authors": ["Author1", "Author2", ...],
    "tags": ["Tag1", "Tag2", ...]
  },
  ...
}
```

```json
// ./data/collections.json
{
  "<COLLECTION UUID>": {
    "name": "Collection Name",
    "desc": "Collection Description",
    "songs": [
      "<YT VIDEO ID 1>",
      "<YT VIDEO ID 2>",
      ...
    ]
  },
  ...
}
```

```json
// ./data/collections-meta.json
{
  "order": [
    "<COLLECTION UUID 1>",
    "<COLLECTION UUID 2>",
    ...
  ]
}
```