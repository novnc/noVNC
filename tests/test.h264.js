import Websock from '../core/websock.js';
import Display from '../core/display.js';

import { H264Parser } from '../core/decoders/h264.js';
import H264Decoder from '../core/decoders/h264.js';
import Base64 from '../core/base64.js';
import { supportsWebCodecsH264Decode } from '../core/util/browser.js';

import FakeWebSocket from './fake.websocket.js';

/* This is a 3 frame 16x16 video where the first frame is solid red, the second
 * is solid green and the third is solid blue.
 *
 * The colour space is BT.709. It is encoded into the stream.
 */
const redGreenBlue16x16Video = new Uint8Array(Base64.decode(
    'AAAAAWdCwBTZnpuAgICgAAADACAAAAZB4oVNAAAAAWjJYyyAAAABBgX//4HcRem95tlIt5Ys' +
    '2CDZI+7veDI2NCAtIGNvcmUgMTY0IHIzMTA4IDMxZTE5ZjkgLSBILjI2NC9NUEVHLTQgQVZD' +
    'IGNvZGVjIC0gQ29weWxlZnQgMjAwMy0yMDIzIC0gaHR0cDovL3d3dy52aWRlb2xhbi5vcmcv' +
    'eDI2NC5odG1sIC0gb3B0aW9uczogY2FiYWM9MCByZWY9NSBkZWJsb2NrPTE6MDowIGFuYWx5' +
    'c2U9MHgxOjB4MTExIG1lPWhleCBzdWJtZT04IHBzeT0xIHBzeV9yZD0xLjAwOjAuMDAgbWl4' +
    'ZWRfcmVmPTEgbWVfcmFuZ2U9MTYgY2hyb21hX21lPTEgdHJlbGxpcz0yIDh4OGRjdD0wIGNx' +
    'bT0wIGRlYWR6b25lPTIxLDExIGZhc3RfcHNraXA9MSBjaHJvbWFfcXBfb2Zmc2V0PS0yIHRo' +
    'cmVhZHM9MSBsb29rYWhlYWRfdGhyZWFkcz0xIHNsaWNlZF90aHJlYWRzPTAgbnI9MCBkZWNp' +
    'bWF0ZT0xIGludGVybGFjZWQ9MCBibHVyYXlfY29tcGF0PTAgY29uc3RyYWluZWRfaW50cmE9' +
    'MCBiZnJhbWVzPTAgd2VpZ2h0cD0wIGtleWludD1pbmZpbml0ZSBrZXlpbnRfbWluPTI1IHNj' +
    'ZW5lY3V0PTQwIGludHJhX3JlZnJlc2g9MCByY19sb29rYWhlYWQ9NTAgcmM9YWJyIG1idHJl' +
    'ZT0xIGJpdHJhdGU9NDAwIHJhdGV0b2w9MS4wIHFjb21wPTAuNjAgcXBtaW49MCBxcG1heD02' +
    'OSBxcHN0ZXA9NCBpcF9yYXRpbz0xLjQwIGFxPTE6MS4wMACAAAABZYiEBrxmKAAPVccAAS04' +
    '4AA5DRJMnkycJk4TPwAAAAFBiIga8RigADVVHAAGaGOAANtuAAAAAUGIkBr///wRRQABVf8c' +
    'AAcho4AAiD4='));

/* This is a 3 frame 16x64 video where each picture is encoded as 4 slices
 * (libx264 ultrafast, tune zerolatency, baseline profile, 4 slices). The
 * first frame is solid red, the second is solid green and the third is
 * solid blue, using BT.709 colour space.
 */
const redGreenBlueMultiSlice16x64Video = new Uint8Array(Base64.decode(
    'AAAAAWdCwAraSabgICAoAAADAAgAAAMAFHiRNQAAAAFozgFvIAAAAQYF//8v3EXpvebZSLeW' +
    'LNgg2SPu73gyNjQgLSBjb3JlIDE2NCByMzEwOCAzMWUxOWY5IC0gSC4yNjQvTVBFRy00IEFW' +
    'QyBjb2RlYyAtIENvcHlsZWZ0IDIwMDMtMjAyMyAtIGh0dHA6Ly93d3cudmlkZW9sYW4ub3Jn' +
    'L3gyNjQuaHRtbCAtIG9wdGlvbnM6IGNhYmFjPTAgcmVmPTEgZGVibG9jaz0wOjA6MCBhbmFs' +
    'eXNlPTA6MCBtZT1kaWEgc3VibWU9MCBwc3k9MSBwc3lfcmQ9MS4wMDowLjAwIG1peGVkX3Jl' +
    'Zj0wIG1lX3JhbmdlPTE2IGNocm9tYV9tZT0xIHRyZWxsaXM9MCA4eDhkY3Q9MCBjcW09MCBk' +
    'ZWFkem9uZT0yMSwxMSBmYXN0X3Bza2lwPTEgY2hyb21hX3FwX29mZnNldD0wIHRocmVhZHM9' +
    'MSBsb29rYWhlYWRfdGhyZWFkcz0xIHNsaWNlZF90aHJlYWRzPTAgc2xpY2VzPTQgbnI9MCBk' +
    'ZWNpbWF0ZT0xIGludGVybGFjZWQ9MCBibHVyYXlfY29tcGF0PTAgY29uc3RyYWluZWRfaW50' +
    'cmE9MCBiZnJhbWVzPTAgd2VpZ2h0cD0wIGtleWludD0xMDAga2V5aW50X21pbj0xIHNjZW5l' +
    'Y3V0PTAgaW50cmFfcmVmcmVzaD0wIHJjPWNxcCBtYnRyZWU9MCBxcD00IGlwX3JhdGlvPTEu' +
    'NDAgYXE9MACAAAABZYiEOhmKAAOqcQgACUqhwABteiZk+Z/wAAABZUIhDoRigADqnHAAEo+O' +
    'AANr2AAAAWViIQ6EYoAA6pxwABKPjgADa9gAAAFlIIhDoZigADqnEEAASlUOAANr3EJkQmfg' +
    'AAAAAUGaIqNxQABaejgACvzHAAFxnAAAAUFGiKjcUAAWno4AAr8xwABcZwAAAUFmiKjcUAAW' +
    'no4AAr8xwABcZwAAAUEhoio3FAAFp6OAAK/McAAXGcAAAAABQZpCo3FAAHZ+OAAL40cAAQmc' +
    'AAABQUaQqNxQAB2fjgAC+NHAAEJnAAABQWaQqNxQAB2fjgAC+NHAAEJnAAABQSGkKjcUAAdn' +
    '44AAvjRwABCZwA=='));

function createSolidColorFrameBuffer(color, width, height) {
    const r = (color >> 24) & 0xff;
    const g = (color >> 16) & 0xff;
    const b = (color >> 8) & 0xff;
    const a = (color >> 0) & 0xff;

    const size = width * height * 4;
    let array = new Uint8ClampedArray(size);

    for (let i = 0; i < size / 4; ++i) {
        array[i * 4 + 0] = r;
        array[i * 4 + 1] = g;
        array[i * 4 + 2] = b;
        array[i * 4 + 3] = a;
    }

    return array;
}

function makeMessageHeader(length, resetContext, resetAllContexts) {
    let flags = 0;
    if (resetContext) {
        flags |= 1;
    }
    if (resetAllContexts) {
        flags |= 2;
    }

    let header = new Uint8Array(8);
    let i = 0;

    let appendU32 = (v) => {
        header[i++] = (v >> 24) & 0xff;
        header[i++] = (v >> 16) & 0xff;
        header[i++] = (v >> 8) & 0xff;
        header[i++] = v & 0xff;
    };

    appendU32(length);
    appendU32(flags);

    return header;
}

function wrapRectData(data, resetContext, resetAllContexts) {
    let header = makeMessageHeader(data.length, resetContext, resetAllContexts);
    return Array.from(header).concat(Array.from(data));
}

function testDecodeRect(decoder, x, y, width, height, data, display, depth) {
    let sock;
    let done = false;

    sock = new Websock;
    sock.open("ws://example.com");

    sock.on('message', () => {
        done = decoder.decodeRect(x, y, width, height, sock, display, depth);
    });

    // Empty messages are filtered at multiple layers, so we need to
    // do a direct call
    if (data.length === 0) {
        done = decoder.decodeRect(x, y, width, height, sock, display, depth);
    } else {
        sock._websocket._receiveData(new Uint8Array(data));
    }

    display.flip();

    return done;
}

function almost(a, b) {
    let diff = Math.abs(a - b);
    return diff < 5;
}

describe('H.264 parser', function () {
    const sc4 = [0, 0, 0, 1];
    const sc3 = [0, 0, 1];

    function makeStream(...nals) {
        return new Uint8Array([].concat(...nals));
    }

    it('should parse constrained baseline video', function () {
        let parser = new H264Parser(redGreenBlue16x16Video);

        let frame = parser.parse();
        expect(frame).to.have.property('key', true);

        expect(parser).to.have.property('profileIdc', 66);
        expect(parser).to.have.property('constraintSet', 192);
        expect(parser).to.have.property('levelIdc', 20);

        frame = parser.parse();
        expect(frame).to.have.property('key', false);

        frame = parser.parse();
        expect(frame).to.have.property('key', false);

        frame = parser.parse();
        expect(frame).to.be.null;
    });

    it('should parse multi-slice video into one frame per picture', function () {
        let parser = new H264Parser(redGreenBlueMultiSlice16x64Video);

        let frame = parser.parse();
        expect(frame).to.have.property('key', true);
        expect(frame.frame.length).to.equal(702);

        expect(parser).to.have.property('profileIdc', 66);
        expect(parser).to.have.property('constraintSet', 192);
        expect(parser).to.have.property('levelIdc', 10);

        frame = parser.parse();
        expect(frame).to.have.property('key', false);
        expect(frame.frame.length).to.equal(86);

        frame = parser.parse();
        expect(frame).to.have.property('key', false);
        expect(frame.frame.length).to.equal(86);

        frame = parser.parse();
        expect(frame).to.be.null;
    });

    it('should group multi-slice IDR and non-IDR frames across 3-byte and 4-byte start codes', function () {
        const frame1Bytes = [
            ...sc4, 0x67, 0x42, 0xc0, 0x14, // SPS
            ...sc4, 0x68, 0xce, 0x3c, 0x80, // PPS
            ...sc3, 0x65, 0x88, 0x01,       // IDR slice 0 (first_mb_in_slice = 0)
            ...sc3, 0x65, 0x42, 0x02,       // IDR slice 1 (first_mb_in_slice > 0)
            ...sc4, 0x65, 0x62, 0x03,       // IDR slice 2 (first_mb_in_slice > 0)
        ];
        const frame2Bytes = [
            ...sc4, 0x41, 0x9a, 0x04,       // non-IDR slice 0 (first_mb_in_slice = 0)
            ...sc3, 0x41, 0x46, 0x05,       // non-IDR slice 1 (first_mb_in_slice > 0)
            ...sc3, 0x41, 0x21, 0x06,       // non-IDR slice 2 (first_mb_in_slice > 0)
        ];
        const frame3Bytes = [
            ...sc3, 0x65, 0x88, 0x07,       // IDR slice 0 directly after non-IDR
            ...sc3, 0x65, 0x42, 0x08,       // IDR slice 1
        ];
        const parser = new H264Parser(makeStream(frame1Bytes, frame2Bytes, frame3Bytes));

        let frame = parser.parse();
        expect(frame).to.have.property('key', true);
        expect(Array.from(frame.frame)).to.deep.equal(frame1Bytes);

        frame = parser.parse();
        expect(frame).to.have.property('key', false);
        expect(Array.from(frame.frame)).to.deep.equal(frame2Bytes);

        frame = parser.parse();
        expect(frame).to.have.property('key', true);
        expect(Array.from(frame.frame)).to.deep.equal(frame3Bytes);

        expect(parser.parse()).to.be.null;
    });

    it('should split pictures on SPS, PPS, SEI, and AUD without clobbering SPS parameters', function () {
        const frame1Bytes = [
            ...sc4, 0x67, 66, 192, 20,      // SPS #1
            ...sc4, 0x68, 0xce,             // PPS
            ...sc3, 0x65, 0x88, 0x01,       // IDR slice 0
            ...sc3, 0x65, 0x42, 0x02,       // IDR slice 1
        ];
        const frame2Bytes = [
            ...sc4, 0x09, 0x10,             // AUD
            ...sc3, 0x41, 0x9a, 0x03,       // non-IDR slice 0
            ...sc3, 0x41, 0x46, 0x04,       // non-IDR slice 1
        ];
        const frame3Bytes = [
            ...sc3, 0x06, 0x05, 0x00,       // SEI
            ...sc3, 0x41, 0x9a, 0x05,       // non-IDR slice 0
        ];
        const frame4Bytes = [
            ...sc4, 0x68, 0xce,             // PPS
            ...sc3, 0x41, 0x9a, 0x06,       // non-IDR slice 0
        ];
        const frame5Bytes = [
            ...sc4, 0x67, 100, 0, 31,       // SPS #2 (different profile/level)
            ...sc4, 0x68, 0xce,             // PPS
            ...sc3, 0x65, 0x88, 0x07,       // IDR slice 0
            ...sc3, 0x65, 0x42, 0x08,       // IDR slice 1
        ];
        const parser = new H264Parser(makeStream(
            frame1Bytes, frame2Bytes, frame3Bytes, frame4Bytes, frame5Bytes));

        let frame = parser.parse();
        expect(frame).to.have.property('key', true);
        expect(Array.from(frame.frame)).to.deep.equal(frame1Bytes);
        expect(parser).to.have.property('profileIdc', 66);
        expect(parser).to.have.property('constraintSet', 192);
        expect(parser).to.have.property('levelIdc', 20);

        frame = parser.parse();
        expect(frame).to.have.property('key', false);
        expect(Array.from(frame.frame)).to.deep.equal(frame2Bytes);

        frame = parser.parse();
        expect(frame).to.have.property('key', false);
        expect(Array.from(frame.frame)).to.deep.equal(frame3Bytes);

        // Peeking at SPS #2 to end frame 4 must not overwrite SPS #1 metadata
        frame = parser.parse();
        expect(frame).to.have.property('key', false);
        expect(Array.from(frame.frame)).to.deep.equal(frame4Bytes);
        expect(parser).to.have.property('profileIdc', 66);
        expect(parser).to.have.property('constraintSet', 192);
        expect(parser).to.have.property('levelIdc', 20);

        frame = parser.parse();
        expect(frame).to.have.property('key', true);
        expect(Array.from(frame.frame)).to.deep.equal(frame5Bytes);
        expect(parser).to.have.property('profileIdc', 100);
        expect(parser).to.have.property('constraintSet', 0);
        expect(parser).to.have.property('levelIdc', 31);

        expect(parser.parse()).to.be.null;
    });

    it('should keep filler and trailing non-AU-starting NAL units with the current frame', function () {
        const frame1Bytes = [
            ...sc4, 0x65, 0x88, 0x01,       // IDR slice 0
            ...sc3, 0x0c, 0xff, 0x80,       // Filler data between slices
            ...sc3, 0x65, 0x42, 0x02,       // IDR slice 1
            ...sc3, 0x0a,                   // End of sequence after slices
        ];
        const frame2Bytes = [
            ...sc4, 0x09, 0x10,             // AUD starts next picture
            ...sc3, 0x41, 0x9a, 0x03,       // non-IDR slice 0
        ];
        const parser = new H264Parser(makeStream(frame1Bytes, frame2Bytes));

        let frame = parser.parse();
        expect(frame).to.have.property('key', true);
        expect(Array.from(frame.frame)).to.deep.equal(frame1Bytes);

        frame = parser.parse();
        expect(frame).to.have.property('key', false);
        expect(Array.from(frame.frame)).to.deep.equal(frame2Bytes);

        expect(parser.parse()).to.be.null;
    });

    it('should return null for buffers or trailing NAL units without slices', function () {
        let parser = new H264Parser(new Uint8Array(0));
        expect(parser.parse()).to.be.null;

        parser = new H264Parser(makeStream(
            [...sc4, 0x67, 66, 192, 20],
            [...sc4, 0x68, 0xce],
        ));
        expect(parser.parse()).to.be.null;
        expect(parser).to.have.property('profileIdc', 66);
        expect(parser).to.have.property('constraintSet', 192);
        expect(parser).to.have.property('levelIdc', 20);

        const idrBytes = [
            ...sc4, 0x65, 0x88, 0x01,
            ...sc3, 0x65, 0x42, 0x02,
        ];
        parser = new H264Parser(makeStream(
            idrBytes,
            [...sc4, 0x09, 0x10],           // trailing AUD with no following slice
        ));
        let frame = parser.parse();
        expect(frame).to.have.property('key', true);
        expect(Array.from(frame.frame)).to.deep.equal(idrBytes);
        expect(parser.parse()).to.be.null;
    });

    it('should safely handle truncated SPS, truncated slices, and empty NAL units', function () {
        // Truncated SPS (missing levelIdc) must not read into the next NAL unit
        let parser = new H264Parser(makeStream(
            [...sc4, 0x67, 66, 192],
            [...sc3, 0x65, 0x88, 0x01],
        ));
        let frame = parser.parse();
        expect(frame).to.have.property('key', true);
        expect(parser.profileIdc).to.be.null;
        expect(parser.constraintSet).to.be.null;
        expect(parser.levelIdc).to.be.null;
        expect(parser.parse()).to.be.null;

        // Truncated 1-byte slice followed by a valid slice
        const slice1 = [...sc4, 0x41];
        const slice2 = [...sc3, 0x41, 0x88, 0x01];
        parser = new H264Parser(makeStream(slice1, slice2));
        frame = parser.parse();
        expect(frame).to.have.property('key', false);
        expect(Array.from(frame.frame)).to.deep.equal(slice1);
        frame = parser.parse();
        expect(frame).to.have.property('key', false);
        expect(Array.from(frame.frame)).to.deep.equal(slice2);
        expect(parser.parse()).to.be.null;

        // Truncated 1-byte slice at EOF after a valid slice, plus bare trailing start code
        const withTruncated = [
            ...sc4, 0x65, 0x88, 0x01,
            ...sc3, 0x65,
            ...sc3,
        ];
        parser = new H264Parser(makeStream(withTruncated));
        frame = parser.parse();
        expect(frame).to.have.property('key', true);
        expect(Array.from(frame.frame)).to.deep.equal(withTruncated);
        expect(parser.parse()).to.be.null;
    });
});

describe('H.264 decoder unit test', function () {
    let decoder;

    beforeEach(function () {
        if (!supportsWebCodecsH264Decode) {
            this.skip();
            return;
        }
        decoder = new H264Decoder();
    });

    it('creates and resets context', function () {
        let context = decoder._getContext(1, 2, 3, 4);
        expect(context._width).to.equal(3);
        expect(context._height).to.equal(4);
        expect(decoder._contexts).to.not.be.empty;
        decoder._resetContext(1, 2, 3, 4);
        expect(decoder._contexts).to.be.empty;
    });

    it('resets all contexts', function () {
        decoder._getContext(0, 0, 1, 1);
        decoder._getContext(2, 2, 1, 1);
        expect(decoder._contexts).to.not.be.empty;
        decoder._resetAllContexts();
        expect(decoder._contexts).to.be.empty;
    });

    it('caches contexts', function () {
        let c1 = decoder._getContext(1, 2, 3, 4);
        c1.lastUsed = 1;
        let c2 = decoder._getContext(1, 2, 3, 4);
        c2.lastUsed = 2;
        expect(Object.keys(decoder._contexts).length).to.equal(1);
        expect(c1.lastUsed).to.equal(c2.lastUsed);
    });

    it('deletes oldest context', function () {
        for (let i = 0; i < 65; ++i) {
            let context = decoder._getContext(i, 0, 1, 1);
            context.lastUsed = i;
        }

        expect(decoder._findOldestContextId()).to.equal('1,0,1,1');
        expect(decoder._contexts[decoder._contextId(0, 0, 1, 1)]).to.be.undefined;
        expect(decoder._contexts[decoder._contextId(1, 0, 1, 1)]).to.not.be.null;
        expect(decoder._contexts[decoder._contextId(63, 0, 1, 1)]).to.not.be.null;
        expect(decoder._contexts[decoder._contextId(64, 0, 1, 1)]).to.not.be.null;
    });
});

describe('H.264 decoder functional test', function () {
    let decoder;
    let display;

    before(FakeWebSocket.replace);
    after(FakeWebSocket.restore);

    beforeEach(function () {
        if (!supportsWebCodecsH264Decode) {
            this.skip();
            return;
        }
        decoder = new H264Decoder();
        display = new Display(document.createElement('canvas'));
        display.resize(16, 16);
    });

    it('should handle H.264 rect', async function () {
        let data = wrapRectData(redGreenBlue16x16Video, false, false);
        let done = testDecodeRect(decoder, 0, 0, 16, 16, data, display, 24);
        expect(done).to.be.true;
        await display.flush();
        let targetData = createSolidColorFrameBuffer(0x0000ffff, 16, 16);
        expect(display).to.have.displayed(targetData, almost);
    });

    it('should handle specific context reset', async function () {
        let data = wrapRectData(redGreenBlue16x16Video, false, false);
        let done = testDecodeRect(decoder, 0, 0, 16, 16, data, display, 24);
        expect(done).to.be.true;
        await display.flush();
        let targetData = createSolidColorFrameBuffer(0x0000ffff, 16, 16);
        expect(display).to.have.displayed(targetData, almost);

        data = wrapRectData([], true, false);
        done = testDecodeRect(decoder, 0, 0, 16, 16, data, display, 24);
        expect(done).to.be.true;
        await display.flush();

        expect(decoder._contexts[decoder._contextId(0, 0, 16, 16)]._decoder).to.be.null;
    });

    it('should handle global context reset', async function () {
        let data = wrapRectData(redGreenBlue16x16Video, false, false);
        let done = testDecodeRect(decoder, 0, 0, 16, 16, data, display, 24);
        expect(done).to.be.true;
        await display.flush();
        let targetData = createSolidColorFrameBuffer(0x0000ffff, 16, 16);
        expect(display).to.have.displayed(targetData, almost);

        data = wrapRectData([], false, true);
        done = testDecodeRect(decoder, 0, 0, 16, 16, data, display, 24);
        expect(done).to.be.true;
        await display.flush();

        expect(decoder._contexts[decoder._contextId(0, 0, 16, 16)]._decoder).to.be.null;
    });

    it('should handle multi-slice H.264 rect', async function () {
        display.resize(16, 64);
        let decodeSpy = sinon.spy(VideoDecoder.prototype, 'decode');
        try {
            let data = wrapRectData(redGreenBlueMultiSlice16x64Video, false, false);
            let done = testDecodeRect(decoder, 0, 0, 16, 64, data, display, 24);
            expect(done).to.be.true;
            await display.flush();
            expect(decodeSpy).to.have.been.calledThrice;
            let targetData = createSolidColorFrameBuffer(0x0000ffff, 16, 64);
            expect(display).to.have.displayed(targetData, almost);
        } finally {
            decodeSpy.restore();
        }
    });

    it('should handle multi-slice H.264 stream one picture per rect', async function () {
        display.resize(16, 64);
        const pictures = [
            { bytes: redGreenBlueMultiSlice16x64Video.subarray(0, 702), color: 0xff0000ff },
            { bytes: redGreenBlueMultiSlice16x64Video.subarray(702, 788), color: 0x00ff00ff },
            { bytes: redGreenBlueMultiSlice16x64Video.subarray(788), color: 0x0000ffff },
        ];
        let decodeSpy = sinon.spy(VideoDecoder.prototype, 'decode');
        try {
            for (const picture of pictures) {
                let data = wrapRectData(picture.bytes, false, false);
                let done = testDecodeRect(decoder, 0, 0, 16, 64, data, display, 24);
                expect(done).to.be.true;
                await display.flush();
                let targetData = createSolidColorFrameBuffer(picture.color, 16, 64);
                expect(display).to.have.displayed(targetData, almost);
            }
            expect(decodeSpy).to.have.been.calledThrice;
        } finally {
            decodeSpy.restore();
        }
    });
});
