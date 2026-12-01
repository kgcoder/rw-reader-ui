/*
RW Reader UI

Copyright (c) 2025 Karen Grigorian
Code licensed under the MIT License. See LICENSE.

This software implements document types defined by the Reader's Web project.

Reader's Web document types are licensed under CC BY-ND 4.0 and are maintained externally.

For the official list of document types and specifications, see:
https://github.com/kgcoder/readers-web-specs
*/

import g from './Globals.js'


const currentRequests = new Set()
const responseCache = new Map()


// True when the host has said it can't fetch pages on other sites right now
// (hostAdapter.canFetchCrossOriginPages === false) and `url` is on another site.
// Hosts that don't define the field can always fetch them.
export function isCrossOriginFetchBlocked(url) {
  if (g.hostAdapter.canFetchCrossOriginPages !== false) return false
  if (!g.readingManager.mainDocData) return false
  try {
    const currentPageUrl = g.readingManager.mainDocData.url
    return new URL(url, currentPageUrl).hostname !== new URL(currentPageUrl).hostname
  } catch (e) {
    return false
  }
}

// Lets the host tell the user why `url` can't be loaded (optional adapter method).
export function notifyCrossOriginFetchBlocked(url) {
  if (typeof g.hostAdapter.showCrossOriginFetchBlocked === 'function') {
    g.hostAdapter.showCrossOriginFetchBlocked(url)
  }
}


export function fetchWebPage(url, options = {}) {
  if (!g.readingManager.mainDocData) return

  // Not even attempted; `isBlocked` tells callers the host has already informed the user.
  if (isCrossOriginFetchBlocked(url)) {
    notifyCrossOriginFetchBlocked(url)
    return Promise.resolve({text: '', error: new Error('Cross-origin fetching is unavailable: ' + url), isBlocked: true})
  }

  if (responseCache.has(url)) return Promise.resolve(responseCache.get(url))
  if (currentRequests.has(url)) return
  currentRequests.add(url)

  return new Promise(async (resolve) => {

    const currentPageUrl = g.readingManager.mainDocData.url
    const currentPageHostname = new URL(currentPageUrl).hostname

    try {
      const requestedPageHostname = new URL(url).hostname

      if (requestedPageHostname === currentPageHostname) {
        try {
          const result = await fetch(url)
          const text = await result.text()
          const response = {text, error: ''}
          currentRequests.delete(url)
          responseCache.set(url, response)
          resolve(response)
        } catch (e) {
          currentRequests.delete(url)
          resolve({error: e, text: ''})
        }
        return
      }

      const response = await g.hostAdapter.fetchWebPage(url, { ...options, currentPageUrl })
      currentRequests.delete(url)
      if (!response.error) responseCache.set(url, response)
      resolve(response)

    } catch (e) {
      currentRequests.delete(url)
      resolve({error: e, text: 'Something is wrong with the URL'})
    }
  })
}

export function invalidateCacheForUrl(url) {
  for (const key of responseCache.keys()) {
    if (key.startsWith(url)) {
      responseCache.delete(key)
    }
  }
}
