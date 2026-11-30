/*
RW Reader UI

Copyright (c) 2025 Karen Grigorian
Code licensed under the MIT License. See LICENSE.

This software implements document types defined by the Reader's Web project.

Reader's Web document types are licensed under CC BY-ND 4.0 and are maintained externally.

For the official list of document types and specifications, see:
https://github.com/kgcoder/readers-web-specs
*/

import { escapeXml, getXMlAndDataArrayFromJSONConnections } from "../helpers.js"


// Finds an Embedded CDOC or CONDOC in an HTML document and returns the equivalent standalone source.
// The data is in #cdoc-data / #condoc-data as structured JSON; the title is the page's <title>.
// Returns {isCondoc, forced, source} or null.
export function getEmbeddedCdocOrCondocSource(doc, pageUrl) {
    const pageTitle = doc.title || ''

    const cdocData = readJsonScript(doc, 'cdoc-data')
    if (cdocData && typeof cdocData.svg === 'string' && cdocData.svg.trim()) {
        return { isCondoc: false, forced: !!cdocData.forced, source: buildCdocSource(cdocData, pageTitle || pageUrl || '') }
    }

    const condocData = readJsonScript(doc, 'condoc-data')
    if (condocData && typeof condocData.main === 'string' && condocData.main.trim()) {
        return { isCondoc: true, forced: !!condocData.forced, source: buildCondocSource(condocData, pageTitle) }
    }

    return null
}


function readJsonScript(doc, id) {
    const script = doc.getElementById(id)
    if (!script) return null
    try {
        const json = JSON.parse(script.textContent)
        return (json && typeof json === 'object') ? json : null
    } catch (e) {
        console.error(`JSON parse error in #${id}`, e)
        return null
    }
}


function getConnectionsString(json) {
    try {
        const { connectionsString } = getXMlAndDataArrayFromJSONConnections(json)
        return connectionsString || ''
    } catch (e) {
        console.error('Invalid connections JSON', e)
        return ''
    }
}


export function buildCdocSource(cdocDataJSON, title) {
    const titleString = title ? `<title>${escapeXml(title)}</title>\n` : ''
    const republishingPolicy = cdocDataJSON['republishing-policy']
    const republishingPolicyString = (typeof republishingPolicy === 'string' && republishingPolicy)
        ? `<republishing-policy>${escapeXml(republishingPolicy)}</republishing-policy>\n` : ''
    const metadataString = (titleString || republishingPolicyString) ? `<metadata>\n${titleString}${republishingPolicyString}</metadata>\n\n` : ''

    return `<cdoc>\n\n${metadataString}${cdocDataJSON.svg.trim()}\n\n${getConnectionsString(cdocDataJSON)}</cdoc>`
}


export function buildCondocSource(condocDataJSON, title) {
    const titleString = title ? `<title>${escapeXml(title)}</title>\n\n` : ''
    const description = condocDataJSON.description
    const descriptionString = (typeof description === 'string' && description)
        ? `<description>${escapeXml(description)}</description>\n\n` : ''
    const mainString = `<main>${escapeXml(condocDataJSON.main.trim())}</main>\n\n`

    return `<condoc>\n\n${titleString}${descriptionString}${mainString}${getConnectionsString(condocDataJSON)}</condoc>`
}
