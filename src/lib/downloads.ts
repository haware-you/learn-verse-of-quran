type Release = { tag_name: string; assets: { name: string; download_count: number }[] };

/** From this version on, the website and the updater inside the app download differently named files. */
const SEPARATE_FROM = [0, 23];

/** Website downloads in all, and per version. `website` is null where the two cannot be told apart. */
export function countDownloads(releases: Release[]) {
  const versions = releases.map(({ tag_name, assets }) => {
    const count = (name: string) => assets.find((a) => a.name === name)?.download_count ?? 0;
    const version = tag_name.replace(/^v/, "");
    const [major, minor] = version.split(".").map(Number);
    const separate = major > SEPARATE_FROM[0] || minor >= SEPARATE_FROM[1];
    const site = count("MurajaahKu-Android.apk");
    return separate ? { version, website: site, app: count("MurajaahKu.apk") } : { version, website: null, app: count("MurajaahKu.apk") + site };
  });
  return { website: versions.reduce((sum, v) => sum + (v.website ?? 0), 0), versions };
}
