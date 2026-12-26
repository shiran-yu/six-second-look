// Both look to the right, the scene turns the owner round. Each contour runs from the forehead to the neck.

const READER_TO_LIPS =
  "M50 130C108 126 141 152 145 192C147 206 148 214 145 224C147 237 160 249 165 261C169 271 164 278 156 278C152 279 151 281 152 284";
const READER_SHUT =
  "C153 289 161 291 161 296C161 300 156 301 153 303C157 304 160 307 159 311C158 316 150 317 150 323C150 328 155 333 154 341C152 356 140 364 122 364C108 364 98 360 90 354L96 440H-10V130Z";
const READER_OPEN =
  "C153 288 161 288 161 293C161 297 157 298 152 298C147 298 141 299 139 304C139 309 146 312 151 313C157 313 160 316 159 320C158 325 150 325 150 331C150 336 154 341 153 348C151 363 139 371 121 371C107 371 97 366 90 358L96 440H-10V130Z";

/** Who saw the page. Closes the eyes to remember, and says it. */
export function Reader() {
  return (
    <g>
      <path className="scene-skin scene-until-words" d={READER_TO_LIPS + READER_SHUT} />
      <path className="scene-line scene-until-words" d="M151 303Q141 305 133 302" />
      <g className="scene-from-words">
        <path className="scene-ink" d="M130 296H158Q154 305 157 316H130Z" />
        <path className="scene-skin" d={READER_TO_LIPS + READER_OPEN} />
      </g>
      <path
        className="scene-ink"
        d="M142 168C132 124 104 100 50 100C-10 100-40 150-40 220V392C6 398 54 388 74 352C48 348 34 322 42 286L71 252C80 202 122 200 142 168Z"
      />
      <path className="scene-skin" d="M46 292C32 276 32 246 52 244C70 243 76 262 66 276C60 285 58 296 46 292Z" />
      <circle className="scene-deep" cx="48" cy="286" r="5" />
      <path className="scene-line" d="M108 218C115 212 126 211 134 215" />
      <path className="scene-line scene-from-look" d="M106 240C112 249 125 250 133 242" />
      <circle className="scene-ink scene-until-look scene-reads" cx="125" cy="241" r="6" />
      <path className="scene-deep" d="M-10 420L6 410C28 438 70 438 96 401C176 418 242 472 258 600H-10Z" />
    </g>
  );
}

/** Whose page it is. Looks from mark to mark, and smiles. */
export function Owner() {
  return (
    <g>
      <g className="scene-perks-up">
        <path
          className="scene-tan"
          d="M50 130C108 128 136 150 141 190C143 204 144 212 141 222C142 236 158 248 162 261C164 270 158 276 149 277C147 279 147 282 148 285C150 290 156 292 156 297C156 300 152 302 149 303C153 304 156 307 155 311C154 316 147 317 147 323C147 329 151 334 150 342C148 357 135 365 116 365C103 365 95 361 88 356L94 450H-10V130Z"
        />
        <path
          className="scene-ink"
          d="M140 180C156 160 150 126 124 110C92 88 34 84 0 108C-36 134-36 200-30 246C-28 280-24 306-14 330C10 330 28 316 42 288L62 250L76 266C82 246 72 216 84 200C98 188 124 196 140 180Z"
        />
        <path className="scene-tan" d="M42 292C28 276 28 246 48 244C66 243 72 262 62 276C56 285 54 296 42 292Z" />
        <circle className="scene-line" cx="114" cy="238" r="20" />
        <path className="scene-line" d="M94 239L68 244M134 234L143 235" />
        <circle className="scene-ink scene-follows" cx="120" cy="242" r="5.5" />
        <path className="scene-line scene-brow" d="M100 208C109 201 122 201 131 206" />
        <path className="scene-line scene-until-mark" d="M148 303Q138 305 130 302" />
        <path className="scene-line scene-from-mark" d="M148 303C138 307 126 304 120 294" />
      </g>
      <path className="scene-mid" d="M-10 426L6 412C28 438 68 438 94 404C170 420 224 472 238 600H-10Z" />
    </g>
  );
}

/** The owner's hand: four fingers round the edge of the page, and the arm that comes from below. */
export function Hand() {
  return (
    <g transform="translate(0 5)">
      <path
        className="scene-tan"
        d="M384 383C400 381 424 380 438 384C456 390 468 408 498 442L462 482C450 469 437 459 421 454C410 450 400 448 388 447C374 446 374 432 384 431L377 431C363 430 363 415 375 415L373 415C359 414 360 399 374 399L383 399C370 398 371 384 384 383Z"
      />
      <path className="scene-finger-gaps" d="M374 399Q394 396 412 398.5M373 415Q400 411.5 424 415.5M377 431Q392 429 407 432" />
      <path className="scene-light" d="M452 478L492 435Q498 429 505 434C544 462 582 488 620 508V610H520C500 566 478 528 451 487Q448 482 452 478Z" />
    </g>
  );
}
