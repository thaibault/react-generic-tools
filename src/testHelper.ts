// #!/usr/bin/env babel-node
// -*- coding: utf-8 -*-
/** @module testHelper */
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
import type {FunctionComponent, ReactElement, ReactNode} from 'react'
import type {Root as ReactRoot} from 'react-dom/client'

import type {TestHookOptions, TestEnvironment, TestHookResult} from './type'

import {afterEach, beforeEach} from '@jest/globals'
import {globalContext} from 'clientnode'
import {createElement} from 'react'
import {flushSync} from 'react-dom'
import {createRoot} from 'react-dom/client'
import {act} from 'react'
// endregion
;(globalContext as typeof globalContext & {IS_REACT_ACT_ENVIRONMENT: boolean})
    .IS_REACT_ACT_ENVIRONMENT = true

/**
 * Prepares a test environment which provides a fresh render container before
 * and cleans it up after each test.
 * @param currentBeforeEach - Hook to register setup logic with.
 * @param currentAfterEach - Hook to register teardown logic with.
 * @returns Test environment with container, render and hook runner.
 */
export const prepareTestEnvironment = (
    currentBeforeEach: typeof beforeEach, currentAfterEach: typeof afterEach
): TestEnvironment => {
    let root: null | ReactRoot = null

    const result: TestEnvironment = {
        container: null,
        render: <T = HTMLElement>(
            component: ReactNode, flush = true
        ): null | T => {
            act(() => {
                if (root)
                    if (flush)
                        flushSync(() => {
                            if (root)
                                root.render(component)
                        })
                    else
                        root.render(component)
                else
                    console.error(
                        'You call "render" outside a testing context.'
                    )
            })

            return (
                result.container?.childNodes.length ?
                    result.container.childNodes[0] :
                    result.container
            ) as unknown as T
        },
        runHook: <
            R = unknown,
            P extends Array<unknown> = Array<unknown>,
            WP extends {
                children:
                    FunctionComponent<{parameters: P}> |
                    ReactElement<
                        {parameters: P}, FunctionComponent<{parameters: P}>
                    >
            } = {
                children: ReactElement<
                    {parameters: P}, FunctionComponent<{parameters: P}>
                >
            }
        >(
            hook: (...parameters: P) => R,
            /*
                eslint-disable @typescript-eslint/no-useless-default-assignment
            */
            givenOptions: Partial<TestHookOptions<P, WP>> = {}
            /*
                eslint-enable @typescript-eslint/no-useless-default-assignment
            */
        ): TestHookResult<R, P> => {
            const options: TestHookOptions<P, WP> = {
                flush: true,
                parameters: [] as unknown as P,
                wrapper: null,
                ...givenOptions
            }
            const hookResult = {} as unknown as {value: R}

            /**
             * Component executing the hook under test and saving its result.
             * @param properties - Component properties.
             * @param properties.parameters - Parameters to call the hook with.
             * @returns Nothing to render.
             */
            const TestComponent = ({parameters}: {parameters: P}) => {
                hookResult.value = hook(...parameters)

                return null
            }

            /**
             * Renders the hook test component (optionally wrapped) with given
             * parameters.
             * @param parameters - Parameters to call the hook with.
             */
            const render = (...parameters: P): void => {
                let componentElement: (
                    ReactElement<
                        {parameters: P}, FunctionComponent<{parameters: P}>
                    > |
                    ReactElement<WP, FunctionComponent<WP>>
                ) = createElement(TestComponent, {parameters})

                if (options.wrapper)
                    componentElement = createElement(
                        options.wrapper.component,
                        {
                            ...(options.wrapper.properties || {} as WP),
                            children: componentElement
                        } as WP
                    )

                act(() => {
                    if (root)
                        if (options.flush)
                            flushSync(() => {
                                if (root)
                                    root.render(componentElement)
                            })
                        else
                            root.render(componentElement)
                    else
                        console.error(
                            'You call "render" outside a testing context.'
                        )
                })
            }

            render(...options.parameters)

            return {result: hookResult, render}
        }
    }

    currentBeforeEach(() => {
        result.container = document.createElement('div')
        result.container.setAttribute('class', 'test-wrapper')
        document.body.appendChild(result.container)

        if (!root)
            act(() => {
                root = createRoot(result.container as HTMLDivElement)
            })
    })

    currentAfterEach(() => {
        if (root)
            act(() => {
                if (root)
                    root.unmount()
                root = null
            })

        result.container?.remove()
        result.container = null
    })

    return result
}

export default prepareTestEnvironment
