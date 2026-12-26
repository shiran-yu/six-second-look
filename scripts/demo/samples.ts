// Invented answers for the demo pages, so their results are not empty before anyone has looked.
// The app labels them as samples and never counts them among real answers. Practice readers in a room
// write some of them too: see shared/demo/practice.ts.

import type { Call } from "../../shared/score.ts";

export type SampleAnswer = {
  role: string; // one of the page's role options
  remembered?: string; // matched against the terms by the seed, and not stored
  tapped: readonly string[]; // term labels
  glance: { x: number; y: number }; // fractions of the page
  call: Call;
};

export const samplesBySlug: Record<string, readonly SampleAnswer[]> = {
  "demo-1": [
    {
      role: "Staff Nurse",
      remembered: "Staff nurse, acute medicine. Triage and a big unit at night.",
      tapped: ["Triage", "Acute Medical Unit", "NMC Registration", "IV therapy"],
      glance: { x: 0.31, y: 0.07 },
      call: "yes",
    },
    {
      role: "Staff Nurse",
      remembered: "NMC registration, 28 beds",
      tapped: ["NMC Registration", "Acute Medical Unit", "Immediate Life Support", "Healthcare Assistant"],
      glance: { x: 0.24, y: 0.27 },
      call: "yes",
    },
    {
      role: "Staff Nurse",
      tapped: ["Acute Medical Unit", "Triage", "Immediate Life Support", "SystmOne"],
      glance: { x: 0.27, y: 0.37 },
      call: "yes",
    },
    {
      role: "Staff Nurse",
      remembered: "immediate life support, seven years",
      tapped: ["Immediate Life Support", "NMC Registration", "Acute Medical Unit"],
      glance: { x: 0.35, y: 0.2 },
      call: "maybe",
    },
    {
      role: "Medical Receptionist",
      tapped: ["Healthcare Assistant", "Acute Medical Unit", "Datix"],
      glance: { x: 0.52, y: 0.6 },
      call: "no",
    },
    {
      role: "Staff Nurse",
      remembered: "Acute medical unit, IV therapy, cannulation",
      tapped: ["Acute Medical Unit", "IV therapy", "cannulation", "NMC Registration", "Triage"],
      glance: { x: 0.29, y: 0.43 },
      call: "yes",
    },
    {
      role: "Staff Nurse",
      tapped: ["NMC Registration", "Acute Medical Unit", "Triage", "Emergency Call Handler"],
      glance: { x: 0.22, y: 0.09 },
      call: "maybe",
    },
    {
      role: "Staff Nurse",
      remembered: "A nurse with NMC registration",
      tapped: ["NMC Registration", "Immediate Life Support", "IV therapy"],
      glance: { x: 0.4, y: 0.08 },
      call: "yes",
    },
  ],
  "demo-2": [
    {
      role: "Senior Backend Engineer",
      remembered: "Payments, Kotlin, lots of numbers",
      tapped: ["Kotlin", "Kafka", "PostgreSQL"],
      glance: { x: 0.55, y: 0.11 },
      call: "yes",
    },
    {
      role: "Senior DevOps Engineer",
      remembered: "Kubernetes",
      tapped: ["Kubernetes", "Software Engineer", "RabbitMQ"],
      glance: { x: 0.12, y: 0.22 },
      call: "maybe",
    },
    {
      role: "Senior Backend Engineer",
      tapped: ["PCI DSS", "Software Engineer", "GraphQL"],
      glance: { x: 0.14, y: 0.12 },
      call: "maybe",
    },
    {
      role: "Senior Backend Engineer",
      remembered: "backend engineer, card payments",
      tapped: ["PCI DSS", "Kafka", "RabbitMQ"],
      glance: { x: 0.45, y: 0.04 },
      call: "yes",
    },
    {
      role: "Senior Web Developer",
      tapped: ["Software Engineer", "MongoDB", "GraphQL"],
      glance: { x: 0.1, y: 0.35 },
      call: "no",
    },
    {
      role: "Senior Backend Engineer",
      tapped: ["Kotlin", "Kubernetes", "PostgreSQL", "MongoDB"],
      glance: { x: 0.6, y: 0.23 },
      call: "maybe",
    },
    {
      role: "Senior Backend Engineer",
      remembered: "Too much text. Kotlin?",
      tapped: ["Kotlin"],
      glance: { x: 0.33, y: 0.05 },
      call: "no",
    },
    {
      role: "Senior Backend Engineer",
      remembered: "Kotlin and Kafka",
      tapped: ["Kotlin", "Kafka", "Marlow Falls University", "Rust"],
      glance: { x: 0.58, y: 0.27 },
      call: "maybe",
    },
  ],
  "demo-3": [
    {
      role: "Catering Assistant",
      remembered: "waitress in a tea room",
      tapped: ["Waitress", "The Lantern Yard Hotel"],
      glance: { x: 0.5, y: 0.1 },
      call: "no",
    },
    {
      role: "Restaurant Manager",
      remembered: "Works in a restaurant, friendly",
      tapped: ["Waitress", "front of house", "WSET Level 2"],
      glance: { x: 0.4, y: 0.2 },
      call: "maybe",
    },
    {
      role: "Catering Assistant",
      tapped: ["The Lantern Yard Hotel", "Waitress", "food hygiene"],
      glance: { x: 0.36, y: 0.29 },
      call: "no",
    },
    {
      role: "Restaurant Manager",
      remembered: "Runs a place with a team of 26",
      tapped: ["rota planning", "food hygiene", "silver service"],
      glance: { x: 0.42, y: 0.62 },
      call: "yes",
    },
    {
      role: "Hotel Manager",
      remembered: "hotel bar",
      tapped: ["Waitress", "front of house", "OpenTable"],
      glance: { x: 0.45, y: 0.45 },
      call: "maybe",
    },
    {
      role: "Restaurant Manager",
      tapped: ["The Lantern Yard Hotel", "First Aid", "Waitress"],
      glance: { x: 0.5, y: 0.08 },
      call: "maybe",
    },
    {
      role: "Catering Assistant",
      remembered: "Hard-working. School in Marlbeck.",
      tapped: ["Waitress", "WSET Level 2"],
      glance: { x: 0.34, y: 0.17 },
      call: "no",
    },
    {
      role: "Restaurant Manager",
      remembered: "general manager at the end",
      tapped: ["front of house", "rota planning", "Waitress", "Personal Licence"],
      glance: { x: 0.38, y: 0.72 },
      call: "maybe",
    },
  ],
};
