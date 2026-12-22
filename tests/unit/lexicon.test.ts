import assert from "node:assert/strict";
import { test } from "node:test";
import {
  degrees,
  fieldsOfStudy,
  generalSkills,
  impliedSkills,
  languages,
  occupations,
  plainCertificates,
  sameThing,
  seniorityWords,
  vagueSkills,
  writtenWithCapitals,
} from "../../shared/lexicon.ts";
import { isName, matchTerms, oneOf } from "../../shared/terms.ts";

const required = [
  "healthcare", "retail", "teaching", "trades", "finance", "design", "software", "logistics", "hospitality",
  "property", "architecture", "science", "media", "beauty", "leisure", "security", "cleaning", "land", "clinics",
  "catering",
];

test("the word lists cover the occupations the product promises", () => {
  const ids = occupations.map((occupation) => occupation.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of required) assert.ok(ids.includes(id), id);
  for (const occupation of occupations) {
    assert.ok(occupation.titles.length >= 12, `${occupation.id}: ${occupation.titles.length} jobs`);
    assert.ok(occupation.skills.length >= 35, `${occupation.id}: ${occupation.skills.length} skills`);
    assert.ok(occupation.names.length >= 8, `${occupation.id}: ${occupation.names.length} names`);
    assert.ok(occupation.certificates.length >= 4, `${occupation.id}: ${occupation.certificates.length} certificates`);
  }
});

test("every occupation has enough names and abilities to draw decoys from", () => {
  const isCommon = oneOf([...impliedSkills, ...vagueSkills, ...generalSkills]);
  for (const { id, names, certificates, skills } of occupations) {
    const usable = [...names, ...certificates].filter(isName);
    assert.ok(usable.length >= 12, `${id}: ${usable.length} names`);
    const telling = skills.filter((skill) => !isCommon(skill));
    assert.ok(telling.length >= 25, `${id}: ${telling.length} abilities`);
    for (const name of names) assert.ok(isName(name), name);
    for (const skill of skills) assert.ok(!isName(skill), skill);
  }
});

test("every implied skill is in an occupation's list", () => {
  const skills = new Set(occupations.flatMap((occupation) => occupation.skills));
  assert.deepEqual(impliedSkills.filter((term) => !skills.has(term)), []);
});

test("every plain certificate is in an occupation's list", () => {
  const certificates = new Set(occupations.flatMap((occupation) => occupation.certificates));
  assert.deepEqual(plainCertificates.filter((term) => !certificates.has(term)), []);
});

test("common jobs outside offices, wards and shops are known by name", () => {
  const titles = new Set(occupations.flatMap((occupation) => occupation.titles.flat()));
  for (const title of [
    "Paralegal", "Estate Agent", "Pharmacist", "Social Worker", "HGV Driver", "Carpenter", "Civil Engineer",
    "Dental Nurse", "Hairdresser", "Chef", "Security Officer", "Cleaner", "Call Centre Agent", "HR Officer",
    "Procurement Officer", "Logistics Planner", "Laboratory Technician", "Journalist", "Translator",
    "Fitness Instructor", "Architect", "Bookkeeper", "Teaching Assistant", "Optician", "Farm Worker",
  ]) {
    assert.ok(titles.has(title), title);
  }
});

test("every label is one to four words with no stray spaces", () => {
  const labels = [
    ...occupations.flatMap((occupation) => [...occupation.titles.flat(), ...occupation.skills, ...occupation.names, ...occupation.certificates]),
    ...generalSkills,
    ...degrees,
    ...fieldsOfStudy,
    ...languages,
    ...writtenWithCapitals,
  ];
  for (const label of labels) {
    assert.equal(label, label.trim().replace(/\s+/g, " "), label);
    assert.ok(label.split(" ").length <= 4, label);
    assert.ok(label.length <= 48, label);
  }
});

test("no list repeats a term", () => {
  for (const occupation of occupations) {
    const tested = [...occupation.skills, ...occupation.names, ...occupation.certificates];
    for (const list of [occupation.titles.flat(), tested]) {
      const lower = list.map((term) => term.toLowerCase());
      const repeated = lower.filter((term, index) => lower.indexOf(term) !== index);
      assert.deepEqual(repeated, [], occupation.id);
    }
  }
  const shortForms = sameThing.flat().map((term) => term.toLowerCase());
  assert.deepEqual(
    shortForms.filter((term, index) => shortForms.indexOf(term) !== index),
    [],
    "a term belongs to one sameThing list",
  );
});

test("job titles carry no level word, so the level can be copied onto every role option", () => {
  for (const title of occupations.flatMap((occupation) => occupation.titles.flat())) {
    const first = title.split(" ")[0]!.toLowerCase();
    assert.ok(!seniorityWords.includes(first), title);
  }
});

test("two jobs in one occupation are never names for each other", () => {
  for (const occupation of occupations) {
    occupation.titles.forEach((names, index) => {
      const others = occupation.titles.filter((_, other) => other !== index).flat();
      for (const name of names) {
        assert.ok(!others.some((other) => other.toLowerCase() === name.toLowerCase()), `${occupation.id}: ${name}`);
      }
    });
  }
});

test("every short form matches its full form", () => {
  for (const group of sameThing) {
    const [first, ...rest] = group;
    for (const other of rest) {
      assert.deepEqual(matchTerms([first!], `We use ${other} every day`), [first], `${first} / ${other}`);
      assert.deepEqual(matchTerms([other], `We use ${first} every day`), [other], `${other} / ${first}`);
    }
  }
});

test("every term in the lists is found in text that says it", () => {
  for (const occupation of occupations) {
    const { titles, skills, names, certificates } = occupation;
    for (const term of [...titles.flat(), ...skills, ...names, ...certificates]) {
      assert.deepEqual(matchTerms([term], `Worked with ${term}, daily`), [term], term);
      assert.deepEqual(matchTerms([term], "Nothing of the kind is written here"), [], term);
    }
  }
});
