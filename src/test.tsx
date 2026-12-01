// #!/usr/bin/env babel-node
// -*- coding: utf-8 -*-
'use strict'
/* !
    region header
    Copyright Torben Sickert (info["~at~"]tsickert.com) 16.12.2012

    License
    -------

    This library written by Torben Sickert stands under a creative commons
    naming 4.0 international license.
    See https://creativecommons.org/licenses/by/4.0/deed.de
    endregion
*/
// region imports
import {afterEach, beforeEach, describe, expect, test} from '@jest/globals'
import {mkdtemp, readFile, rm, writeFile} from 'fs/promises'
import {tmpdir} from 'os'
import {join, resolve} from 'path'
import {act, useLayoutEffect} from 'react'

import {getChanges} from './debugHelper'
import {
    Pagination,
    useIsMounted,
    useIsomorphicLayoutEffect,
    useMemorizedValue,
    useReferenceState
} from './index'
import {
    decodeHTMLEntities,
    determineEndTagIndex,
    FALLBACK_FILE_NAME,
    getTargetFilePath,
    loadTemplate,
    parseTemplate,
    renderTemplate,
    TARGET_DIRECTORY_NAME,
    writePreRenderedFiles
} from './preRender'
import prepareTestEnvironment from './testHelper'
// endregion
const {render, runHook} = prepareTestEnvironment(beforeEach, afterEach)

describe('hooks', () => {
    test('useMemorizedValue', () => {
        const {render: rerender, result} = runHook(
            (value: object, dependency: number) =>
                useMemorizedValue(value, dependency),
            {parameters: [{a: 1}, 1]}
        )
        const first = result.value

        rerender({a: 1}, 1)
        expect(result.value).toBe(first)

        rerender({a: 2}, 2)
        expect(result.value).not.toBe(first)
        expect(result.value).toStrictEqual({a: 2})
    })
    test('useReferenceState', () => {
        const {render: rerender, result} = runHook(
            () => useReferenceState('initial' as null | string)
        )

        act(() => {
            result.value[1](null)
        })
        rerender()
        expect(result.value[0]).toStrictEqual('initial')

        act(() => {
            result.value[1]('reference')
        })
        rerender()
        expect(result.value[0]).toStrictEqual('reference')
    })
    test('useIsomorphicLayoutEffect', () => {
        // NOTE: A browser environment is available here.
        expect(useIsomorphicLayoutEffect).toBe(useLayoutEffect)
    })
    test('useIsMounted', () => {
        const values: Array<boolean> = []
        /**
         * Records and shows whether it has been mounted.
         * @returns Mounted indicator as text.
         */
        const Component = () => {
            const mounted = useIsMounted()
            values.push(mounted)

            return <span>{mounted ? 'yes' : 'no'}</span>
        }

        expect(render(<Component />)?.textContent).toStrictEqual('yes')
        /*
            NOTE: The first render (as during server side rendering and
            hydration) is not mounted. The following update is rendered
            synchronously.
        */
        expect(values).toStrictEqual([false, true])
    })
})
describe('Pagination', () => {
    test('renders nothing if everything fits on one page', () => {
        expect(render(<Pagination pageSize={10} total={10} />)?.childNodes)
            .toHaveLength(0)
    })
    test('renders page items', () => {
        const node = render(<Pagination pageSize={10} total={30} />)

        expect(node?.className).toStrictEqual('pagination')
        expect(Array.from(node?.querySelectorAll('li') ?? []).map(
            (item) => item.textContent
        )).toStrictEqual(['previous', '1', '2', '3', 'next'])
    })
    test('uses given render function and class name', () => {
        const node = render(<Pagination
            className="pages"
            page={2}
            pageSize={10}
            render={({page, selected, type}) =>
                type === 'page' ? `${String(page)}${selected ? '*' : ''}` : ''
            }
            total={30}
        />)

        expect(node?.className).toStrictEqual('pages')
        expect(node?.textContent).toStrictEqual('12*3')
    })
})
describe('debugHelper', () => {
    test('getChanges', () => {
        expect(getChanges({a: 1, b: {c: 2}}, {a: 1, b: {c: 2}}))
            .toStrictEqual([])
        expect(getChanges<object, unknown>(
            {a: 1, b: {c: 2}, d: 3}, {a: 2, b: {c: 2}}
        )).toStrictEqual([
            {newValue: 2, oldValue: 1, path: ['a']},
            {newValue: undefined, oldValue: 3, path: ['d']}
        ])
    })
})
describe('preRender', () => {
    const NAMES = {
        applicationClassName: 'app',
        initialDataAttributeName: 'data-initial',
        preRenderedAttributeName: 'data-pre-rendered'
    }
    const MARKUP =
        '<!doctype html><html><body>' +
        '<div class="app" data-initial="{&quot;a&quot;:&#39;&lt;b&gt;&amp;' +
        '&#39;}"><span>loading...</span></div>' +
        '<script src="index.js"></script></body></html>'

    test('decodeHTMLEntities', () => {
        expect(decodeHTMLEntities('plain')).toStrictEqual('plain')
        expect(decodeHTMLEntities('&quot;a&quot;')).toStrictEqual('"a"')
        expect(decodeHTMLEntities('&apos;&LT;b&#x3E;&amp;'))
            .toStrictEqual('\'<b>&')
        expect(decodeHTMLEntities('&#39;')).toStrictEqual('\'')
        expect(decodeHTMLEntities('&amp;amp;')).toStrictEqual('&amp;')
        expect(decodeHTMLEntities('&unknown;')).toStrictEqual('&unknown;')
    })
    test('determineEndTagIndex', () => {
        expect(determineEndTagIndex('', 'div', 0)).toStrictEqual(-1)
        expect(determineEndTagIndex('</div>', 'div', 0)).toStrictEqual(0)
        expect(determineEndTagIndex('<div></div></div>', 'div', 0))
            .toStrictEqual(11)
        // NOTE: Self closing elements do not need an end tag.
        expect(determineEndTagIndex('<div/>a</div>', 'div', 0))
            .toStrictEqual(7)
        // NOTE: Elements with prefixed names are ignored.
        expect(determineEndTagIndex('<divx></divx></div>', 'div', 0))
            .toStrictEqual(13)
        expect(determineEndTagIndex('a/b></DIV>', 'div', 0)).toStrictEqual(4)
        expect(determineEndTagIndex('<div><div></div></div>', 'div', 0))
            .toStrictEqual(-1)
    })
    describe('parseTemplate', () => {
        test('extracts initial data and splits markup', () => {
            expect(parseTemplate(MARKUP, NAMES)).toStrictEqual({
                prefix:
                    '<!doctype html><html><body><div class="app" ' +
                    'data-initial="{&quot;a&quot;:&#39;&lt;b&gt;&amp;&#39;}" ' +
                    'data-pre-rendered>',
                serializedInitialData: '{"a":\'<b>&\'}',
                suffix: '</div><script src="index.js"></script></body></html>'
            })
        })
        test('supports any tag name, nested equal elements and classes', () => {
            expect(parseTemplate(
                '<MAIN id="a" class=\'b app c\'><main><main/>x</main></MAIN>' +
                '<main></main>',
                NAMES
            )).toStrictEqual({
                prefix: '<MAIN id="a" class=\'b app c\' data-pre-rendered>',
                serializedInitialData: '{}',
                suffix: '</MAIN><main></main>'
            })
        })
        test('throws for missing application nodes', () => {
            expect(() => parseTemplate('<div class="app-other"></div>', NAMES))
                .toThrow('Could not find application dom node')
            expect(() => parseTemplate(
                '<span class="app"><span></span>', NAMES
            )).toThrow('Could not find end of application dom node ("</span>")')
        })
    })
    test('renderTemplate', () => {
        expect(renderTemplate(
            {prefix: '<a>', serializedInitialData: '{}', suffix: '</a>'}, 'b'
        )).toStrictEqual('<a>b</a>')
    })
    describe('getTargetFilePath', () => {
        test('derives file names from locations', () => {
            expect(getTargetFilePath({location: '/a'}, '/base'))
                .toStrictEqual('/base/a.html')
            expect(getTargetFilePath({location: '/a/b/?c=d#e'}, '/base'))
                .toStrictEqual('/base/a/b.html')
            expect(getTargetFilePath({location: 'a'}))
                .toStrictEqual(resolve(TARGET_DIRECTORY_NAME, 'a.html'))
        })
        test('uses explicitly given file names', () => {
            expect(getTargetFilePath(
                {fileName: `a/${FALLBACK_FILE_NAME}`, location: '/'}, '/base'
            )).toStrictEqual('/base/a/**')
        })
        test('rejects invalid targets', () => {
            for (const location of [
                {location: '/'},
                {location: '/../a'},
                {fileName: '../a', location: '/a'},
                {fileName: '/a', location: '/a'},
                {fileName: '', location: '/a'}
            ])
                expect(() => getTargetFilePath(location))
                    .toThrow('Invalid target')
        })
    })
    describe('files', () => {
        let basePath = ''

        beforeEach(async () => {
            basePath = await mkdtemp(join(tmpdir(), 'react-generic-tools-'))
        })
        afterEach(async () => {
            await rm(basePath, {force: true, recursive: true})
        })

        test('loadTemplate', async () => {
            const filePath = join(basePath, 'index.html')
            await writeFile(filePath, MARKUP)

            expect(await loadTemplate(NAMES, filePath))
                .toStrictEqual(parseTemplate(MARKUP, NAMES))
        })
        test('writePreRenderedFiles', async () => {
            const template = parseTemplate(MARKUP, NAMES)

            expect(await writePreRenderedFiles(
                template,
                (location: string) => `<p>${location}</p>`,
                [
                    {location: '/a'},
                    {location: '/b/c'},
                    {fileName: FALLBACK_FILE_NAME, location: '/'}
                ],
                basePath
            )).toStrictEqual([
                join(basePath, 'a.html'),
                join(basePath, 'b/c.html'),
                join(basePath, FALLBACK_FILE_NAME)
            ])
            expect(await readFile(join(basePath, 'b/c.html'), 'utf8'))
                .toStrictEqual(renderTemplate(template, '<p>/b/c</p>'))
            expect(await readFile(join(basePath, FALLBACK_FILE_NAME), 'utf8'))
                .toStrictEqual(renderTemplate(template, '<p>/</p>'))
        })
    })
})
