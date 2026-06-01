#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { exportRunCsv, runSuite, summarizeRun, validateSuite } from '../lib/evaluator'

type Options = {
  file: string
  json: boolean
  csv?: string
  failUnder?: number
}

const options = parseArgs(process.argv.slice(2))

if (!options.file) {
  printUsage()
  process.exit(1)
}

const raw = readFileSync(options.file, 'utf8')
const suite = validateSuite(JSON.parse(raw))
const run = runSuite(suite)
const summary = summarizeRun(suite, run)

if (options.csv) {
  writeFileSync(options.csv, exportRunCsv(suite, run), 'utf8')
}

if (options.json) {
  process.stdout.write(`${JSON.stringify({ suite, run, summary }, null, 2)}\n`)
} else {
  process.stdout.write(`\n${suite.name}\n`)
  process.stdout.write(`Run: ${run.id}\n`)
  process.stdout.write(`Average score: ${summary.averageScore}\n`)
  process.stdout.write(`Pass rate: ${summary.passRate}%\n\n`)

  for (const item of summary.variantSummaries) {
    const variant = suite.variants.find((candidate) => candidate.id === item.variantId)
    process.stdout.write(
      `${variant?.name ?? item.variantId}: ${item.averageScore} avg, ${item.passRate}% pass, ${item.failedCases} failed\n`,
    )
  }

  if (options.csv) {
    process.stdout.write(`\nCSV written to ${options.csv}\n`)
  }
}

if (options.failUnder !== undefined && summary.averageScore < options.failUnder) {
  process.stderr.write(
    `\nAverage score ${summary.averageScore} is below --fail-under ${options.failUnder}.\n`,
  )
  process.exit(2)
}

function parseArgs(args: string[]): Options {
  const options: Options = {
    file: '',
    json: false,
  }

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (arg === '--json') {
      options.json = true
    } else if (arg === '--csv') {
      options.csv = requireValue(args, index, '--csv')
      index += 1
    } else if (arg === '--fail-under') {
      options.failUnder = Number(requireValue(args, index, '--fail-under'))
      index += 1
    } else if (!options.file) {
      options.file = arg
    } else {
      throw new Error(`Unknown argument: ${arg}`)
    }
  }

  return options
}

function requireValue(args: string[], index: number, flag: string): string {
  const value = args[index + 1]
  if (!value) {
    throw new Error(`${flag} requires a value.`)
  }
  return value
}

function printUsage(): void {
  const command = basename(process.argv[1] ?? 'evalforge')
  process.stdout.write(`Usage: ${command} <suite.json> [--json] [--csv out.csv] [--fail-under 80]\n`)
}
