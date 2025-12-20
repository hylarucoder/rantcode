# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Rantcode is an Electron desktop application for managing AI coding agents (Claude Code, Codex). It enables document-driven development with a workflow centered around the `rantflow/` directory.

## Quick Links

| Topic | Guide |
|-------|-------|
| [常用命令](/rantflow/guide/001-commands.mdx) | Development commands |
| [架构概览](/rantflow/guide/002-architecture.mdx) | System architecture |
| [开发规范](/rantflow/guide/003-conventions.mdx) | Coding standards |
| [核心概念](/rantflow/guide/004-concepts.mdx) | Runner, Agent, Session |
| [前端约定](/rantflow/guide/005-frontend.mdx) | Frontend patterns |

## Document-Driven Development

The `rantflow/` directory drives development:

- `rantflow/overview/` - Project concepts and use cases
- `rantflow/design/` - Architecture decisions and RFCs
- `rantflow/spec/` - API contracts and module boundaries
- `rantflow/task/` - Task documents that power the Kanban board
- `rantflow/guide/` - Claude Code development guide

Changes to `rantflow/task/*.mdx` automatically reflect in the task board UI.
