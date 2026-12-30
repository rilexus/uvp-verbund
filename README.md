# uvp-verbund

A TypeScript client for the [UVP-Verbund portal](https://www.uvp-verbund.de), where the German states publish procedures with environmental impact assessments. It uses the portal's InGrid OpenSearch interface and needs no API key.

Requires Node.js 22.12 or later.

## Install

The package installs from GitHub and builds itself during the installation:

```sh
npm install github:rilexus/uvp-verbund#v0.1.1
```

With pnpm, first add `uvp-verbund` to `pnpm.onlyBuiltDependencies` in your project's `package.json`, and then run `pnpm add github:rilexus/uvp-verbund#v0.1.1`.

## Usage

```ts
import { UvpClient, WIND_UVP_NUMBERS } from "uvp-verbund";

const client = new UvpClient();

// Every wind farm procedure in two states that changed since October.
for await (const procedure of client.iterate({
  states: ["nw", "ni"],
  uvpNumbers: WIND_UVP_NUMBERS,
  modifiedFrom: "2026-10-01",
})) {
  console.log(procedure.modifiedAt, procedure.title, procedure.location?.label);
}

// One page, up to 100 records.
const page = await client.search({ text: '"Windpark Burggriesbach"', page: 1, pageSize: 20 });

// One procedure, or null.
const procedure = await client.get("901736a8-7455-41c4-92cd-2bd9eecc050a");
```

`search`, `iterate`, and `get` accept `{ signal }` as the last argument to cancel a request.

## Filters

| Parameter | Matches |
| --- | --- |
| `text` | All words, or an exact phrase in double quotes |
| `states` | Any of the state codes, such as `"by"` |
| `types` | Any of `approval`, `negativeScreening`, `foreign`, `spatialPlanning`, or `routeDetermination` |
| `uvpNumbers` | Any of the UVPG annex 1 numbers, such as `"1.6.3"` |
| `modifiedFrom`, `modifiedTo` | The date of the last change to the record, inclusive |
| `rawQuery` | InGrid query syntax, sent unchanged |

## Limitations

- **Applicant:** there's no applicant field. The company name, if present, is in `title` or `description`. The `authorities` field lists the authority, not the applicant.
- **Municipality:** there's no municipality field. `location.label` is free-form, and its format varies by state. For a reliable match, use `location.bbox` with your own municipality boundaries.
- **Dates:** you can filter only by the date of the last change. To filter by decision or display dates, read `steps` and `negativeScreeningDate`.
- **Legal basis:** there's no filter for the BImSchG. Use UVPG numbers for the kind of project. Some records have no number, so a text search can find more.
- **Rate limit:** the portal answers bursts with HTTP 429. Each client sends one request at a time and retries with increasing delays. Share one instance across your app.
- **Coverage:** the portal lists only procedures that involve an environmental assessment or a screening. Don't treat it as a complete list of permits.

## Development

```sh
npm run verify      # type check, offline tests, and build
npm run test:live   # sends a few requests to the portal
```

## Release a new version

Versions follow [semantic versioning](https://semver.org). Choose the part of the version to increase by what changed for people who use the package:

| Part | Use it for |
| --- | --- |
| `patch` | Fixes that don't change the input or the output, such as after the portal changes its interface. |
| `minor` | New methods, filters, or output fields. Before version 1.0.0, also breaking changes. |
| `major` | Breaking changes, such as a renamed or removed field. From 0.x, it releases version 1.0.0. |

Commit your changes on `main`, then run the command with that part:

```sh
npm run release patch # Or minor, or major.
```

The command stops if you have uncommitted changes, if `origin/main` has commits that you don't have, or if `npm run verify` fails. Otherwise, it updates the version in `package.json`, `package-lock.json`, and the install instructions of this README, commits the changes, adds a tag such as `v0.1.1`, and pushes the commit and the tag to GitHub.

The command doesn't run the tests against the real portal. After changes in `src/`, run `npm run test:live` first.

Projects that pin a version keep it until you change the tag in their `package.json`.

## License

[MIT](LICENSE). The license covers this code, not the portal's data.
