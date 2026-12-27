import fs from 'fs'
import { NEW_LINE } from '../src/constants'
import { lines2tree } from '../src/lines2tree'

describe("lines2tree - transform file to a json tree", () => {
    it("removes only the first space or tab when unfolding lines", () => {
        const input = "DESCRIPTION:This is a lo\r\n ng description\r\n  that ends \r\n\there"
        expect(lines2tree(input)).toEqual({
            DESCRIPTION: "This is a long description that ends here"
        })
    })

    it("keeps quoted delimiters inside parameter values", () => {
        const input = [
            "BEGIN:VEVENT",
            'ATTENDEE;CN="Doe: J; A=B";ROLE=CHAIR:mailto:j@example.com',
            "END:VEVENT"
        ]
        expect(lines2tree(input)).toEqual({
            VEVENT: [{
                ATTENDEE: {
                    key: "ATTENDEE",
                    __value__: "mailto:j@example.com",
                    CN: "Doe: J; A=B",
                    ROLE: "CHAIR"
                }
            }]
        })
    })

    it("preserves equals signs in unquoted parameters and punctuation in values", () => {
        expect(lines2tree(['X-ITEM;X-TOKEN=a=b:"plain:value";other'])).toEqual({
            "X-ITEM": {
                key: "X-ITEM",
                __value__: '"plain:value";other',
                "X-TOKEN": "a=b"
            }
        })
    })

    const filenames = [
        'blank_description',
        'blank_line_end',
        'blank_line_mid',
        'daily_recur',
        'day_long_recur_yearly',
        'duration_instead_of_dtend',
        'forced_types',
        'google_birthday',
        'minimal',
        'multiple_rrules',
        'only_dtstart_date',
        'only_dtstart_time',
        'parserv2',
        'recur_instances',
        'recur_instances_finite',
        'utc_negative_zero',
    ]
    filenames.map(filename => {
        it(`parses ${filename}.ics correctly`, () => {
            const file = fs.readFileSync(`./samples/ics/${filename}.ics`, 'utf-8')
            const json = fs.readFileSync(`./samples/json/${filename}.json`, 'utf-8')
            const lines = file.split(NEW_LINE)
            const obj = lines2tree(lines)
    
            const generatesJSON = JSON.stringify(obj, null, 2)
            expect(generatesJSON).toEqual(json)
        })
    })
})
