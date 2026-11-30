// #!/usr/bin/env babel-node
// -*- coding: utf-8 -*-
/** @module debugHelper */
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
import {limit, Logger, represent} from 'clientnode'
import {useEffect, useRef} from 'react'
// endregion
export const log =
    new Logger({name: 'react-generic-tools.debug-helper', level: 'debug'})

export interface ChangedValue<Type> {
    path: Array<string>
    oldValue: Type
    newValue: Type
}
/**
 * Recursively determines all differences between two values. Plain objects
 * are compared key by key (including removed keys) until given recursion
 * limit is reached.
 * @param oldValue - Previous value.
 * @param newValue - Current value.
 * @param path - Key path to given values.
 * @param recursiveLimit - Maximum number of nested levels to traverse.
 * @returns List of changed values with their paths and old and new values.
 */
export const getChanges = <Type, SubValue>(
    oldValue: Type,
    newValue: Type,
    path: Array<string> = [],
    recursiveLimit = 10
)=> {
    if (Object.is(oldValue, newValue))
        return []

    if (
        oldValue !== null && typeof oldValue === 'object' &&
        !Array.isArray(oldValue) &&
        !(typeof Blob !== 'undefined' && oldValue instanceof Blob) &&

        newValue !== null && typeof newValue === 'object' &&
        !Array.isArray(newValue) &&
        !(typeof Blob !== 'undefined' && newValue instanceof Blob)
    ) {
        if (recursiveLimit === 0)
            return [{
                oldValue: oldValue,
                newValue: newValue,
                path: path.concat('__RECURSIVE_LIMIT_REACHED__')
            }]

        let changes: Array<ChangedValue<SubValue>> = []
        // NOTE: Respect removed keys as well.
        for (const name of new Set(
            Object.keys(oldValue).concat(Object.keys(newValue))
        ))
            changes = changes.concat(
                getChanges(
                    oldValue[name as keyof Type] as SubValue,
                    newValue[name as keyof Type] as SubValue,
                    path.concat(name),
                    recursiveLimit - 1
                )
            )

        return changes
    }

    return [{oldValue: oldValue, newValue: newValue, path}]
}

/**
 * Retrieves the value given in the previous render cycle.
 * @param value - Current value to remember for the next render cycle.
 * @returns Value given in the previous render cycle.
 */
export const useOldValue = <Type>(value: Type) => {
    const reference = useRef<Type>(undefined)

    useEffect(
        () => {
            reference.current = value
        },
        [value]
    )

    return reference.current
}

/**
 * Logs all changes of given value compared to the previous render cycle.
 * @param value - Value to observe.
 * @param description - Path prefix to use in log messages.
 * @param recursiveLimit - Maximum number of nested levels to compare.
 */
export const useLogChanges = <Type>(
    value: Type, description: Array<string> | string = [], recursiveLimit = 10
)=> {
    const oldValue = useOldValue(value)
    const changes = getChanges(
        oldValue,
        value,
        ([] as Array<string>).concat(description),
        recursiveLimit
    )

    for (const {path, oldValue, newValue} of changes) {
        const locator = path.length > 0 ?
            ` in "${path.join('.')}"` :
            ''

        void log.debug(
            `Change found${locator}; old value:`,
            `"${limit(represent(oldValue))}"; new value:`,
            `"${limit(represent(newValue))}"`
        )
    }
}
