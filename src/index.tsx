// #!/usr/bin/env babel-node
// -*- coding: utf-8 -*-
/** @module Generic */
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
import type {Page} from 'clientnode'
import type {FunctionComponent, ReactElement} from 'react'

import type {PaginationProperties} from './type'

import {paginate} from 'clientnode'
import {useEffect, useLayoutEffect, useMemo, useState} from 'react'
// endregion
// region hooks
/**
 * Custom hook to memorize any values with a default empty array. Useful if
 * using previous constant complex object within a render function.
 * @param value - Value to memorize.
 * @param dependencies - Optional dependencies when to update given value.
 * @returns Given cached value.
 */
export function useMemorizedValue<T = unknown>(
    value: T, ...dependencies: Array<unknown>
): T {
    return useMemo<T>(() => value, dependencies)
}
/**
 * Use state wrapper to deal with references. It only sets a new state if the
 * given reference isn't null.
 * @param initialValue - To set state to.
 * @returns Whatever "useState" would return.
 */
export const useReferenceState = (function<T = unknown>(initialValue: T) {
    const [value, setValue] = useState(initialValue)

    return [
        value,
        useMemorizedValue((reference: T | null) => {
            if (reference !== null)
                setValue(reference)
        })
    ]
}) as typeof useState
/**
 * Layout effect which falls back to a regular effect if no browser
 * environment is available (for example during server side rendering) to
 * avoid warnings. Effects are not executed there anyway.
 */
export const useIsomorphicLayoutEffect =
    typeof window === 'undefined' ? useEffect : useLayoutEffect
/**
 * Indicates whether the component has been mounted in the browser. It is
 * "false" during server side rendering (pre-rendering) and the browser's
 * first render which hydrates the pre-rendered markup, so both produce the
 * same markup. Content which may be outdated in pre-rendered markup (like
 * time dependent data) should only be rendered afterward.
 * NOTE: A layout effect is used so the following update is rendered
 * synchronously before the browser paints (no intermediate state is shown
 * after hydration).
 * @returns Mounted indicator.
 */
export const useIsMounted = (): boolean => {
    const [mounted, setMounted] = useState(false)

    useIsomorphicLayoutEffect(
        () => {
            setMounted(true)
        },
        []
    )

    return mounted
}
// endregion
// region components
/**
 * Renders a pagination list if total number of items exceeds page size.
 * @param properties - Pagination properties. Remaining properties are
 * forwarded to the list element.
 * @param properties.boundaryCount - Number of always visible pages at the
 * beginning and end.
 * @param properties.className - Class name of the wrapping element.
 * @param properties.disabled - Indicates whether items should be disabled.
 * @param properties.hideNextButton - Indicates whether to hide the next
 * button.
 * @param properties.hidePrevButton - Indicates whether to hide the previous
 * button.
 * @param properties.page - Current page.
 * @param properties.pageSize - Number of items per page.
 * @param properties.render - Renders the content of a given pagination item.
 * @param properties.showFirstButton - Indicates whether to show a first page
 * button.
 * @param properties.showLastButton - Indicates whether to show a last page
 * button.
 * @param properties.siblingCount - Number of visible pages before and after
 * the current page.
 * @param properties.total - Total number of items.
 * @returns React element.
 */
export const Pagination: FunctionComponent<Partial<PaginationProperties>> = ({
    boundaryCount = 1,
    className = 'pagination',
    disabled = false,
    hideNextButton = false,
    hidePrevButton = false,
    page = 1,
    pageSize = 5,
    render = ({page, type}): string =>
        type === 'page' ? String(page) : type,
    showFirstButton = false,
    showLastButton = false,
    siblingCount = 1,
    total = 100,
    ...additionalProperties
}): ReactElement => (
    total > (pageSize ?? 1) ?
        <div className={className}>
            <ul {...additionalProperties}>
                {paginate({
                    boundaryCount,
                    disabled,
                    hideNextButton,
                    hidePrevButton,
                    page,
                    pageSize,
                    showFirstButton,
                    showLastButton,
                    siblingCount,
                    total
                }).map((item: Page): ReactElement =>
                    <li key={
                        item.type +
                        (typeof item.page === 'number' ?
                            `-${String(item.page)}` :
                            ''
                        )
                    }>{render(item)}</li>
                )}
            </ul>
        </div> :
        <></>
)
// endregion
