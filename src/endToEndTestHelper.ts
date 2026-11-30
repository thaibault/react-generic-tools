// #!/usr/bin/env babel-node
// -*- coding: utf-8 -*-
/** @module endToEndTestHelper */
'use strict'
/* !
    region header
    [Project page](https://tsickert.com/react-material-input)

    Copyright Torben Sickert (info["~at~"]tsickert.com) 16.12.2012

    License
    -------

    This library written by Torben Sickert stands under a creative commons
    naming 4.0 international license.
    See https://creativecommons.org/licenses/by/4.0/deed.de
    endregion
*/
// region imports
import type {Locator, Page} from 'playwright-core'

import {expect} from '@playwright/test'
// endregion
export interface BaseLocator {
    locator: Locator['locator']
    getByRole: Locator['getByRole']
}

/**
 * Checks whether both given locators point to the same or an equal node.
 * @param firstLocator - First locator to compare.
 * @param secondLocator - Second locator to compare.
 * @returns A promise resolving to a boolean indicating whether both locators
 * match the same or an equal node.
 */
export const isSameLocator =
    async (firstLocator: Locator, secondLocator: Locator): Promise<boolean> => {
        const firstHandle = await firstLocator.elementHandle()
        const secondHandle = await secondLocator.elementHandle()

        return firstLocator.page().evaluate(
            (compare) => {
                if (compare.left === compare.right)
                    return true

                return compare.left.isEqualNode(compare.right)
            },
            {left: firstHandle, right: secondHandle}
        )
    }

/**
 * Waits until the network is idle and the optionally given loading spinner
 * has been detached.
 * @param page - Page to wait for.
 * @param loadingSpinner - Optional loading indicator to wait for.
 * @returns A promise resolving when loading has finished.
 */
export const waitForFinishedLoading = async (
    page: Page, loadingSpinner?: Locator
) => {
    await page.waitForLoadState('networkidle')

    if (loadingSpinner && await loadingSpinner.isVisible())
        await expect(loadingSpinner).not.toBeAttached()
}

/**
 * Formats given date as "YYYY-MM-DD" like playwright expects date inputs.
 * @param date - Date to format.
 * @returns Formatted date string.
 */
export const formatEndUserDate = (date: Date) =>
    /*
        NOTE: Playwright does not work with the local date time string
        representation like it is visible in browser:

        date.toLocaleDateString()
     */
    `${String(date.getFullYear())}-` +
    `${String(date.getMonth() + 1).padStart(2, '0')}-` +
    String(date.getDate()).padStart(2, '0')
/**
 * Formats given date's time as "HH:MM" like playwright expects time inputs.
 * @param date - Date to format.
 * @returns Formatted time string.
 */
export const formatEndUserTime = (date: Date) =>
    /*
        NOTE: Playwright does not work with the local date time string
        representation like it is visible in browser:

        date.toLocaleTimeString()
    */
    `${String(date.getHours()).padStart(2, '0')}:` +
    String(date.getMinutes()).padStart(2, '0')
/**
 * Forwards all browser console messages of given page to the local console.
 * @param page - Page to forward console messages from.
 */
export const forwardLogging = (page: Page) => {
    page.on(
        'console',
        ((message) => {
            const type = message.type()
                .replace('warning', 'warn')
                .replace('verbose', 'debug') as
                'info'
            if (typeof console[type] === 'function')
                console[type](message.text())
            else
                console.error(
                    `Could not forward message of type "${type}":`,
                    message.text()
                )
        })
    )
}
