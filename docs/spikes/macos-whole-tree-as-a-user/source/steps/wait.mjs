// ABOUTME: Card #1501 step: waits the seconds given and starts nothing, so the maker can wait for the
// coordinator's answer through a recorded command.
// Usage (as step arguments): <seconds>
const [seconds] = process.argv.slice(2);
await new Promise((r) => setTimeout(r, Number(seconds) * 1000));
console.log(`waited ${seconds} s`);
