// Generates src/data/countries.json: a compact copy of the fields the app needs from
// mledoze/countries (`world-countries`, ODbL 1.0) and IANA time zones (`countries-and-timezones`, MIT).
// Run with `npm run countries` after upgrading either package.
import fs from 'node:fs';
import worldCountries from 'world-countries';
import ct from 'countries-and-timezones';

const out = (worldCountries as any[]).map((c) => {
  const tz = ct.getCountry(c.cca2);
  return {
    cca2: c.cca2,
    cca3: c.cca3,
    ccn3: c.ccn3,
    name: c.name.common,
    official: c.name.official,
    capital: c.capital?.[0] ?? null,
    region: c.region,
    subregion: c.subregion ?? '',
    languages: Object.values(c.languages ?? {}),
    currencies: Object.entries(c.currencies ?? {}).map(([code, v]: [string, any]) => ({ code, name: v.name, symbol: v.symbol })),
    latlng: c.latlng,
    area: c.area,
    flag: c.flag,
    borders: c.borders ?? [],
    landlocked: c.landlocked,
    independent: !!c.independent,
    unMember: !!c.unMember,
    idd: c.idd?.root ? c.idd.root + (c.idd.suffixes?.length === 1 ? c.idd.suffixes[0] : '') : null,
    demonym: c.demonyms?.eng?.m ?? null,
    altSpellings: (c.altSpellings ?? []).filter((s: string) => s.length > 3),
    timezones: (tz?.timezones ?? []).map((name: string) => ({ name, utcOffset: ct.getTimezone(name)?.utcOffsetStr ?? '' })),
  };
});
fs.writeFileSync('src/data/countries.json', JSON.stringify(out));
console.log(`Wrote ${out.length} countries`);
