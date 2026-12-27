import {
    COLON,
    EQUAL,
    SPACE,
    SEMICOLON,
    NEW_LINE,

    BEGIN,
    END,

    ComponentType
} from './constants'
import { 
    KeyValue, 
    TreeType 
} from './types'

/**
 * Parses content lines according to RFC5545 {@link https://tools.ietf.org/html/rfc5545#section-3.1}
 * 
 * @remarks not exposed for external use
 * 
 * @example input:
 * 
 * ```
 * DESCRIPTION:This is a lo
 *  ng description
 *   that exists on a long line.
 * ```
 * 
 * @example output:
 * 
 * ```
 * DESCRIPTION:This is a long description that exists on a long line.
 * ```
 * 
 * @param lines array of lines
 * 
 * @returns arrays of lines with content lines merged into a single string for each occurance
 * 
 */
const preprocessing = (lines:string[]):string[] => {
    const output:string[] = []

    for(const line of lines){
        if(line.startsWith(SPACE) || line.startsWith("\t")){
            if(output.length) output[output.length-1] += line.slice(1)
        }else if(line){
            output.push(line)
        }
    }

    return output
}

// Colons and semicolons inside quoted parameters are part of the value.
const findDelimiter = (line:string, delimiter:string, start = 0):number => {
    let quoted = false
    for(let i=start;i<line.length;i++){
        if(line[i] === '"') quoted = !quoted
        if(!quoted && line[i] === delimiter) return i
    }
    return -1
}

/**
 * Returns JSON structure of processed ICS tree
 * 
 * @example output:
 * 
 * ```json
  *  {
 *    "VCALENDAR": [
 *      {
 *        "PRODID": "-//Google Inc//Google Calendar 70.9054//EN",
 *        "VERSION": "2.0",
 *        "CALSCALE": "GREGORIAN",
 *        "X-WR-CALNAME": "calmozilla1@gmail.com",
 *        "X-WR-TIMEZONE": "America/Los_Angeles",
 *        "VTIMEZONE": [
 *          {
 *            "TZID": "America/Los_Angeles",
 *            "X-LIC-LOCATION": "America/Los_Angeles",
 *            "DAYLIGHT": [
 *              {
 *                "TZOFFSETFROM": "-0800",
 *                "TZOFFSETTO": "-0700",
 *                "TZNAME": "PDT",
 *                "DTSTART": "19700308T020000",
 *                "RRULE": "FREQ=YEARLY;BYMONTH=3;BYDAY=2SU"
 *              }
 *            ],
 *            "STANDARD": [
 *              {
 *                "TZOFFSETFROM": "-0700",
 *                "TZOFFSETTO": "-0800",
 *                "TZNAME": "PST",
 *                "DTSTART": "19701101T020000",
 *                "RRULE": "FREQ=YEARLY;BYMONTH=11;BYDAY=1SU"
 *              }
 *            ]
 *          }
 *        ],
 *        "VEVENT": [
 *          {
 *            "DTSTART;TZID=America/Los_Angeles": "20120630T060000",
 *            "DTEND;TZID=America/Los_Angeles": "20120630T070000",
 *            "DTSTAMP": "20120724T212411Z",
 *            "UID": "dn4vrfmfn5p05roahsopg57h48@google.com",
 *            "CREATED": "20120724T212411Z",
 *            "DESCRIPTION": "",
 *            "LAST-MODIFIED": "20120724T212411Z",
 *            "LOCATION": "",
 *            "SEQUENCE": "0",
 *            "STATUS": "CONFIRMED",
 *            "SUMMARY": "Really long event name thing",
 *            "TRANSP": "OPAQUE",
 *            "VALARM": [
 *              {
 *                "ACTION": "EMAIL",
 *                "DESCRIPTION": "This is an event reminder",
 *                "SUMMARY": "Alarm notification",
 *                "ATTENDEE": "mailto:calmozilla1@gmail.com",
 *                "TRIGGER": "-P0DT0H30M0S"
 *              },
 *              {
 *                "ACTION": "DISPLAY",
 *                "DESCRIPTION": "This is an event reminder",
 *                "TRIGGER": "-P0DT0H30M0S"
 *              }
 *            ]
 *          }
 *        ]
 *      }
 *    ]
 *  }
 * ```
 * 
 * @param rawLines input array of string from the ICS file
 */
export const lines2tree = (rawLines: string | string[]):TreeType => {
    if (!Array.isArray(rawLines)) rawLines = rawLines.split(NEW_LINE);
    const lines:string[] = preprocessing(rawLines)
    return process(lines)
}

/**
 * Returns a JSON tree based on ICS format
 * 
 * @param lines raw lines preprocessed for multi content lines
 * @param intend optional, used for debugging tree data
 */
const process = (lines:string[], intend:number = 0):TreeType => {
    const output:TreeType = {}
    let componentName:ComponentType

    for(let i=0;i<lines.length;i++){
        const line = lines[i]
        const index = findDelimiter(line, COLON)

        const key = line.substr(0, index)
        const value = line.substr(index + 1)

        if(key === BEGIN){
            componentName = value as any
            const lastLine = [END, componentName].join(COLON)
            const lastIndex = lines.indexOf(lastLine, i)

            const newLines = lines.slice(i + 1, lastIndex)

            if(newLines.length){
                const tree = process(newLines, intend+1)

                if(!output[componentName])
                    output[componentName] = []

                const array:TreeType[] = output[componentName] as any
                array.push(tree)
                output[componentName] = array

                i = lastIndex
            }
        }else if(line && !line.startsWith(END)){
            const kv = processKeyValue(key, value)
            
            if(kv){
                const k = kv.key
                output[k] = kv
            }else{
                output[key] = value
            }
            
        }
    }

    return output
}


const processKeyValue = (key:string, value:string):KeyValue|null => {
    let separator = key.indexOf(SEMICOLON)
    if(separator === -1) return null

    const obj:KeyValue = {
        key: key.slice(0, separator),
        __value__: value
    }

    while(separator !== -1){
        const start = separator + 1
        separator = findDelimiter(key, SEMICOLON, start)
        const parameter = key.slice(start, separator === -1 ? key.length : separator)
        const equals = parameter.indexOf(EQUAL)
        if(equals !== -1){
            const name = parameter.slice(0, equals)
            obj[name] = parameter.slice(equals + 1).replace(/^"([^"]*)"$/, "$1")
        }
    }

    return obj
}
