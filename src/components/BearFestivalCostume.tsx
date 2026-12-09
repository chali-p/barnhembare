import React from 'react';
import { BearFestivalId } from '../utils/bearFestivals';

interface BearCostumeLayerProps {
  festival: BearFestivalId;
}

/**
 * Neckpiece layer (rendered at neck y=123, right below the head).
 * Replaces the default pink bowtie during festivals. Always pointer-events-none.
 */
export const BearNeckCostume: React.FC<BearCostumeLayerProps> = ({ festival }) => {
  switch (festival) {
    case 'christmas':
      // Cozy crimson scarf with subtle weave marks & twin fringed tails on the right (matching soft flat bear style)
      return (
        <g className="pointer-events-none">
          {/* Twin fringed scarf tails hanging neatly on the right side */}
          <path
            d="M126 125 L133 149 L145 147 L138 122 Z"
            fill="#B8333B"
          />
          <path
            d="M133 125 L139 148 L150 146 L144 123 Z"
            fill="#C83E46"
          />
          {/* Tiny fringe notches at bottom of scarf tail */}
          <line x1="136" y1="147" x2="136" y2="152" stroke="#E5C8BF" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="141" y1="147" x2="141" y2="152" stroke="#E5C8BF" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="146" y1="146" x2="146" y2="151" stroke="#E5C8BF" strokeWidth="1.4" strokeLinecap="round" />
          {/* Main cozy scarf wrap across neck */}
          <path
            d="M73 117 Q110 129 147 117 Q150 126 144 132 Q110 140 76 132 Q70 126 73 117 Z"
            fill="#C83E46"
          />
          {/* Subtle darker crimson weave stripes */}
          <line x1="87" y1="121" x2="85" y2="132" stroke="#A32B33" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="101" y1="124" x2="100" y2="134" stroke="#A32B33" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="117" y1="124" x2="118" y2="134" stroke="#A32B33" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="132" y1="121" x2="134" y2="132" stroke="#A32B33" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      );

    case 'new_year':
      // Sparkling gold & pastel pink festive bowtie
      return (
        <g className="pointer-events-none">
          <path
            d="M110 123 L91 113 Q88 123 91 133 Z"
            fill="#FACC15"
            stroke="#A16207"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M110 123 L129 113 Q132 123 129 133 Z"
            fill="#FACC15"
            stroke="#A16207"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="98" cy="123" r="2.2" fill="#FFFFFF" opacity="0.85" />
          <circle cx="122" cy="123" r="2.2" fill="#FFFFFF" opacity="0.85" />
          <circle cx="110" cy="123" r="5.5" fill="#F472B6" stroke="#9D174D" strokeWidth="2" />
        </g>
      );

    case 'chinese_new_year':
      // Traditional Chinese red Tang collar with golden frog-button knot
      return (
        <g className="pointer-events-none">
          <path
            d="M82 119 Q110 132 138 119 L140 129 Q110 141 80 129 Z"
            fill="#DC2626"
            stroke="#7F1D1D"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Gold trim border */}
          <path
            d="M83 126 Q110 137 137 126"
            fill="none"
            stroke="#FDE047"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Traditional gold Chinese frog clasp */}
          <path d="M101 127 L119 127" stroke="#FDE047" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="110" cy="127" r="4" fill="#FACC15" stroke="#92400E" strokeWidth="1.6" />
        </g>
      );

    case 'songkran':
      // Cheerful pastel aqua Songkran summer bandana collar
      return (
        <g className="pointer-events-none">
          <path
            d="M80 119 Q110 133 140 119 Q142 127 137 132 L110 144 L83 132 Q78 127 80 119 Z"
            fill="#38BDF8"
            stroke="#0369A1"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M89 127 Q110 136 131 127"
            fill="none"
            stroke="#E0F2FE"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeDasharray="4 4"
          />
        </g>
      );

    case 'mothers_day':
      // Thai Sky-Blue & White Jasmine Garland (พวงมาลัยสีฟ้าวันแม่)
      return (
        <g className="pointer-events-none">
          {/* Curved garland ring around neck */}
          <path
            d="M80 120 Q110 142 140 120"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M80 120 Q110 142 140 120"
            fill="none"
            stroke="#60A5FA"
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeDasharray="1 8"
          />
          <path
            d="M80 120 Q110 142 140 120"
            fill="none"
            stroke="#2563EB"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.45"
          />
          {/* Blue ribbon knot + short twin tassels (อุบะสีฟ้า) sitting cleanly above tummy heart */}
          <path
            d="M110 132 L100 126 Q98 132 100 137 Z"
            fill="#3B82F6"
            stroke="#1D4ED8"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M110 132 L120 126 Q122 132 120 137 Z"
            fill="#3B82F6"
            stroke="#1D4ED8"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Left & Right short jasmine-blue drops */}
          <line x1="106" y1="135" x2="104" y2="143" stroke="#93C5FD" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="114" y1="135" x2="116" y2="143" stroke="#93C5FD" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="104" cy="144" r="2.6" fill="#3B82F6" stroke="#1D4ED8" strokeWidth="1.2" />
          <circle cx="116" cy="144" r="2.6" fill="#3B82F6" stroke="#1D4ED8" strokeWidth="1.2" />
          <circle cx="110" cy="132" r="3.6" fill="#DBEAFE" stroke="#1D4ED8" strokeWidth="1.6" />
        </g>
      );

    case 'fathers_day':
      // Thai Golden-Yellow & White Garland (พวงมาลัยสีเหลืองวันพ่อ)
      return (
        <g className="pointer-events-none">
          {/* Curved garland ring around neck */}
          <path
            d="M80 120 Q110 142 140 120"
            fill="none"
            stroke="#FFFBEB"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M80 120 Q110 142 140 120"
            fill="none"
            stroke="#FACC15"
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeDasharray="1 8"
          />
          <path
            d="M80 120 Q110 142 140 120"
            fill="none"
            stroke="#CA8A04"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.45"
          />
          {/* Golden ribbon knot + short twin tassels (อุบะสีเหลือง) sitting cleanly above tummy heart */}
          <path
            d="M110 132 L100 126 Q98 132 100 137 Z"
            fill="#FACC15"
            stroke="#A16207"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M110 132 L120 126 Q122 132 120 137 Z"
            fill="#FACC15"
            stroke="#A16207"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Left & Right short golden drops */}
          <line x1="106" y1="135" x2="104" y2="143" stroke="#FDE047" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="114" y1="135" x2="116" y2="143" stroke="#FDE047" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="104" cy="144" r="2.6" fill="#F59E0B" stroke="#A16207" strokeWidth="1.2" />
          <circle cx="116" cy="144" r="2.6" fill="#F59E0B" stroke="#A16207" strokeWidth="1.2" />
          <circle cx="110" cy="132" r="3.6" fill="#FEF08A" stroke="#A16207" strokeWidth="1.6" />
        </g>
      );

    case 'halloween':
      // Spooky-cute purple & pumpkin-orange Halloween bowtie
      return (
        <g className="pointer-events-none">
          <path
            d="M110 123 L91 113 Q88 123 91 133 Z"
            fill="#FB923C"
            stroke="#7C2D12"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M110 123 L129 113 Q132 123 129 133 Z"
            fill="#FB923C"
            stroke="#7C2D12"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="110" cy="123" r="5.5" fill="#7E22CE" stroke="#4C1D95" strokeWidth="2" />
        </g>
      );

    case 'loy_krathong':
      // Thai golden-pink traditional sash bowtie
      return (
        <g className="pointer-events-none">
          <path
            d="M110 123 L92 114 Q89 123 92 132 Z"
            fill="#FDE047"
            stroke="#A16207"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M110 123 L128 114 Q131 123 128 132 Z"
            fill="#FDE047"
            stroke="#A16207"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="110" cy="123" r="5.2" fill="#F472B6" stroke="#9D174D" strokeWidth="2" />
        </g>
      );

    case 'valentine':
      // Sweet crimson & rose double heart bowtie
      return (
        <g className="pointer-events-none">
          <path
            d="M110 123 L91 113 Q88 123 91 133 Z"
            fill="#FB7185"
            stroke="#9F1239"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M110 123 L129 113 Q132 123 129 133 Z"
            fill="#FB7185"
            stroke="#9F1239"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M110 128 C110 128 103 124 103 120.5 C103 118.5 104.8 117 106.8 117 C108.2 117 109.4 117.8 110 118.9 C110.6 117.8 111.8 117 113.2 117 C115.2 117 117 118.5 117 120.5 C117 124 110 128 110 128 Z"
            fill="#E11D48"
            stroke="#881337"
            strokeWidth="1.5"
          />
        </g>
      );

    case 'childrens_day':
      // Playful sky-blue & yellow star bowtie
      return (
        <g className="pointer-events-none">
          <path
            d="M110 123 L92 114 Q89 123 92 132 Z"
            fill="#38BDF8"
            stroke="#0369A1"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M110 123 L128 114 Q131 123 128 132 Z"
            fill="#38BDF8"
            stroke="#0369A1"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="110" cy="123" r="5.5" fill="#FDE047" stroke="#CA8A04" strokeWidth="2" />
        </g>
      );

    case 'normal':
    default:
      // Soft flat pastel pink bowtie matching the warm cocoa bear tone
      return (
        <g className="pointer-events-none">
          <path
            d="M110 123 L94 115 Q91 123 94 131 Z"
            fill="#EC92A8"
            stroke="#FFFFFF"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M110 123 L126 115 Q129 123 126 131 Z"
            fill="#EC92A8"
            stroke="#FFFFFF"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="110" cy="123" r="5" fill="#F5B6C6" stroke="#FFFFFF" strokeWidth="1.6" />
        </g>
      );
  }
};

/**
 * Headwear & side props layer (rendered on top of the bear SVG).
 * Carefully positioned so Forehead (110,58), Left Cheek (73,96), Nose (110,91),
 * and Tummy Heart (110,156) remain 100% unobstructed and tappable!
 */
export const BearHeadAndPropsCostume: React.FC<BearCostumeLayerProps> = ({ festival }) => {
  switch (festival) {
    case 'christmas':
      // Soft flat Santa hat resting cleanly between the ears + red-and-white striped candy cane in right paw + delicate snowflakes
      return (
        <g className="pointer-events-none">
          {/* Santa Hat Red Crown */}
          <path
            d="M72 44 Q86 4 116 8 Q144 12 154 34 L145 43 L74 44 Z"
            fill="#C83E46"
          />
          {/* Small folded hat tail on right */}
          <path
            d="M142 30 Q157 32 158 43 L144 43 Z"
            fill="#B2323A"
          />
          {/* White Fluffy Pom-pom */}
          <circle cx="158" cy="36" r="8.5" fill="#FFFFFF" />
          {/* White Fluffy Brim sitting neatly across forehead */}
          <rect
            x="70"
            y="37"
            width="80"
            height="14"
            rx="7"
            fill="#FFFFFF"
          />

          {/* Cute Red & White Candy Cane held in right paw */}
          <g transform="translate(154, 114) rotate(12)">
            <path
              d="M14 40 L14 14 A8 8 0 0 0 -2 14"
              fill="none"
              stroke="#C83E46"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
            <path
              d="M14 40 L14 14 A8 8 0 0 0 -2 14"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="7.5"
              strokeLinecap="butt"
              strokeDasharray="4.5 5.5"
              opacity="0.92"
            />
          </g>

          {/* Delicate Soft Winter Snowflakes */}
          <g stroke="#CBD5E1" strokeWidth="1.5" strokeLinecap="round" opacity="0.85">
            {/* Left upper snowflake */}
            <line x1="28" y1="42" x2="28" y2="54" />
            <line x1="22.8" y1="45" x2="33.2" y2="51" />
            <line x1="33.2" y1="45" x2="22.8" y2="51" />
            {/* Left mid snowflake */}
            <line x1="34" y1="88" x2="34" y2="98" />
            <line x1="29.7" y1="90.5" x2="38.3" y2="95.5" />
            <line x1="38.3" y1="90.5" x2="29.7" y2="95.5" />
            {/* Right lower snowflake */}
            <line x1="188" y1="168" x2="188" y2="178" />
            <line x1="183.7" y1="170.5" x2="192.3" y2="175.5" />
            <line x1="192.3" y1="170.5" x2="183.7" y2="175.5" />
          </g>
        </g>
      );

    case 'new_year':
      // Striped pastel party cone hat + confetti stars
      return (
        <g className="pointer-events-none">
          <path
            d="M84 44 L106 -14 L132 42 Z"
            fill="#F472B6"
            stroke="#9D174D"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Diagonal golden festive stripes */}
          <path d="M93 22 L122 16" stroke="#FDE047" strokeWidth="4" strokeLinecap="round" />
          <path d="M88 35 L127 29" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
          {/* Gold Pom-Pom on top */}
          <circle cx="106" cy="-15" r="7.5" fill="#FACC15" stroke="#A16207" strokeWidth="2" />
          {/* Confetti sparkles */}
          <path d="M36 46 L40 38 L44 46 L52 50 L44 54 L40 62 L36 54 L28 50 Z" fill="#FACC15" />
          <path d="M178 34 L181 28 L184 34 L190 37 L184 40 L181 46 L178 40 L172 37 Z" fill="#F472B6" />
          <circle cx="38" cy="128" r="3.5" fill="#38BDF8" />
          <circle cx="186" cy="118" r="3.5" fill="#FACC15" />
        </g>
      );

    case 'childrens_day':
      // Cute colorful propeller cap + pastel pink balloon floating on the left
      return (
        <g className="pointer-events-none">
          {/* Beanie Dome */}
          <path
            d="M78 44 A32 26 0 0 1 142 44 Z"
            fill="#38BDF8"
            stroke="#0369A1"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Center yellow panel */}
          <path
            d="M98 44 Q110 18 122 44 Z"
            fill="#FDE047"
            stroke="#0369A1"
            strokeWidth="2"
          />
          {/* Propeller pin & blades */}
          <line x1="110" y1="18" x2="110" y2="9" stroke="#7C4D33" strokeWidth="2.6" />
          <ellipse cx="97" cy="9" rx="12" ry="4" fill="#F472B6" stroke="#9D174D" strokeWidth="1.8" />
          <ellipse cx="123" cy="9" rx="12" ry="4" fill="#FB923C" stroke="#9A3412" strokeWidth="1.8" />
          <circle cx="110" cy="9" r="3.8" fill="#FACC15" stroke="#A16207" strokeWidth="1.8" />

          {/* Floating Pastel Balloon on left side */}
          <path d="M34 102 Q30 130 44 152" fill="none" stroke="#9D174D" strokeWidth="1.8" />
          <ellipse cx="34" cy="82" rx="16" ry="20" fill="#F9A8D4" stroke="#DB2777" strokeWidth="2.2" />
          <ellipse cx="29" cy="75" rx="4" ry="7" fill="#FFFFFF" opacity="0.55" transform="rotate(-15 29 75)" />
        </g>
      );

    case 'chinese_new_year':
      // Red & gold traditional Chinese cap + lucky Red Envelope (อั่งเปา) beside left paw
      return (
        <g className="pointer-events-none">
          {/* Red Cap Dome */}
          <path
            d="M80 44 Q110 12 140 44 Z"
            fill="#DC2626"
            stroke="#7F1D1D"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Gold Band Trim */}
          <rect
            x="78"
            y="38"
            width="64"
            height="9"
            rx="4.5"
            fill="#FACC15"
            stroke="#92400E"
            strokeWidth="2"
          />
          {/* Gold Top Pearl Button */}
          <circle cx="110" cy="21" r="6" fill="#FACC15" stroke="#92400E" strokeWidth="2" />
          {/* Lucky Red Envelope (อั่งเปา) next to left foot */}
          <g transform="translate(20, 152) rotate(-10)">
            <rect x="0" y="0" width="26" height="34" rx="4" fill="#DC2626" stroke="#7F1D1D" strokeWidth="2.2" />
            <path d="M0 10 Q13 18 26 10" fill="none" stroke="#FDE047" strokeWidth="2" />
            <circle cx="13" cy="18" r="5" fill="#FACC15" stroke="#92400E" strokeWidth="1.4" />
            <rect x="11" y="16" width="4" height="4" fill="#DC2626" />
          </g>
        </g>
      );

    case 'valentine':
      // Adorable heart headband + floating tiny pastel hearts
      return (
        <g className="pointer-events-none">
          {/* Heart Hairclip on left forehead */}
          <path
            d="M86 48 C86 48 73 40 73 32.5 C73 28.5 76.2 25.5 80 25.5 C82.8 25.5 85 27 86 29 C87 27 89.2 25.5 92 25.5 C95.8 25.5 99 28.5 99 32.5 C99 40 86 48 86 48 Z"
            fill="#FB7185"
            stroke="#9F1239"
            strokeWidth="2.2"
          />
          {/* Floating mini hearts */}
          <path
            d="M34 74 C34 74 26 69 26 64.5 C26 62 28 60 30.5 60 C32 60 33.3 61 34 62.2 C34.7 61 36 60 37.5 60 C40 60 42 62 42 64.5 C42 69 34 74 34 74 Z"
            fill="#F472B6"
          />
          <path
            d="M186 58 C186 58 180 54 180 50.5 C180 48.5 181.5 47 183.5 47 C184.7 47 185.5 47.8 186 48.7 C186.5 47.8 187.3 47 188.5 47 C190.5 47 192 48.5 192 50.5 C192 54 186 58 186 58 Z"
            fill="#FB7185"
          />
        </g>
      );

    case 'songkran':
      // Cute Summer Straw Sun Hat with aqua ribbon + playful water droplets & silver bowl
      return (
        <g className="pointer-events-none">
          {/* Straw Hat Wide Brim */}
          <ellipse cx="110" cy="40" rx="43" ry="9.5" fill="#FDE68A" stroke="#B45309" strokeWidth="2.4" />
          {/* Straw Hat Crown */}
          <path
            d="M84 38 Q86 12 110 12 Q134 12 136 38 Z"
            fill="#FEF08A"
            stroke="#B45309"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Aqua-Blue Summer Ribbon Band */}
          <path
            d="M84 34 Q110 41 136 34"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          <path
            d="M84 34 Q110 41 136 34"
            fill="none"
            stroke="#0284C7"
            strokeWidth="1.2"
            strokeLinecap="round"
          />

          {/* Cheerful Songkran Water Droplets */}
          <path
            d="M36 68 Q43 80 36 86 Q29 80 36 68 Z"
            fill="#38BDF8"
            stroke="#0284C7"
            strokeWidth="1.8"
          />
          <path
            d="M188 74 Q194 84 188 89 Q182 84 188 74 Z"
            fill="#7DD3FC"
            stroke="#0284C7"
            strokeWidth="1.8"
          />
          {/* Mini Silver Water Bowl (ขันน้ำสงกรานต์) beside left foot */}
          <g transform="translate(18, 168)">
            <ellipse cx="18" cy="8" rx="15" ry="5" fill="#BAE6FD" stroke="#0284C7" strokeWidth="2" />
            <path
              d="M3 8 Q3 24 18 24 Q33 24 33 8 Z"
              fill="#E2E8F0"
              stroke="#64748B"
              strokeWidth="2"
            />
            <path d="M8 15 Q18 19 28 15" fill="none" stroke="#94A3B8" strokeWidth="1.5" />
          </g>
        </g>
      );

    case 'mothers_day':
      // Cute Pastel Sky-Blue Beret Hat + soft blue heart sparkles (paired with blue garland on neck)
      return (
        <g className="pointer-events-none">
          {/* Beret top stem */}
          <path d="M108 14 Q110 6 115 7" fill="none" stroke="#1D4ED8" strokeWidth="3" strokeLinecap="round" />
          {/* Soft Puffy Sky-Blue Beret */}
          <path
            d="M77 38 C72 20 88 11 110 12 C134 13 147 22 142 38 Q110 45 77 38 Z"
            fill="#93C5FD"
            stroke="#1D4ED8"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Cozy Beret Rim */}
          <path
            d="M80 37 Q110 46 140 37"
            fill="none"
            stroke="#3B82F6"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          {/* Tiny White Heart Pin on the Beret */}
          <path
            d="M110 31 C110 31 104.5 27.6 104.5 24.6 C104.5 23 105.8 21.8 107.4 21.8 C108.5 21.8 109.5 22.4 110 23.3 C110.5 22.4 111.5 21.8 112.6 21.8 C114.2 21.8 115.5 23 115.5 24.6 C115.5 27.6 110 31 110 31 Z"
            fill="#FFFFFF"
            stroke="#2563EB"
            strokeWidth="1.2"
          />
          {/* Soft blue heart accents */}
          <path
            d="M34 86 C34 86 27 82 27 78 C27 76 28.6 74.5 30.8 74.5 C32.2 74.5 33.4 75.3 34 76.4 C34.6 75.3 35.8 74.5 37.2 74.5 C39.4 74.5 41 76 41 78 C41 82 34 86 34 86 Z"
            fill="#60A5FA"
          />
          <circle cx="186" cy="70" r="3" fill="#93C5FD" />
        </g>
      );

    case 'fathers_day':
      // Cute Warm Golden-Yellow Beret Hat + warm gold sparkles (paired with yellow garland on neck)
      return (
        <g className="pointer-events-none">
          {/* Beret top stem */}
          <path d="M108 14 Q110 6 115 7" fill="none" stroke="#A16207" strokeWidth="3" strokeLinecap="round" />
          {/* Soft Puffy Golden-Yellow Beret */}
          <path
            d="M77 38 C72 20 88 11 110 12 C134 13 147 22 142 38 Q110 45 77 38 Z"
            fill="#FDE047"
            stroke="#A16207"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Cozy Beret Rim */}
          <path
            d="M80 37 Q110 46 140 37"
            fill="none"
            stroke="#EAB308"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          {/* Tiny Cream Heart Pin on the Beret */}
          <path
            d="M110 31 C110 31 104.5 27.6 104.5 24.6 C104.5 23 105.8 21.8 107.4 21.8 C108.5 21.8 109.5 22.4 110 23.3 C110.5 22.4 111.5 21.8 112.6 21.8 C114.2 21.8 115.5 23 115.5 24.6 C115.5 27.6 110 31 110 31 Z"
            fill="#FFFBEB"
            stroke="#A16207"
            strokeWidth="1.2"
          />
          {/* Warm golden star & heart sparkles */}
          <path
            d="M36 62 L39 56 L42 62 L48 65 L42 68 L39 74 L36 68 L30 65 Z"
            fill="#FACC15"
          />
          <path
            d="M186 68 C186 68 180 64.5 180 61 C180 59.2 181.5 57.8 183.4 57.8 C184.6 57.8 185.5 58.5 186 59.4 C186.5 58.5 187.4 57.8 188.6 57.8 C190.5 57.8 192 59.2 192 61 C192 64.5 186 68 186 68 Z"
            fill="#FACC15"
            stroke="#CA8A04"
            strokeWidth="1.2"
          />
        </g>
      );

    case 'halloween':
      // Cute Purple Witch Hat + Smiling Mini Pumpkin sitting beside left paw
      return (
        <g className="pointer-events-none">
          {/* Witch Hat Brim */}
          <ellipse cx="108" cy="40" rx="44" ry="10" fill="#6B21A8" stroke="#3B0764" strokeWidth="2.6" />
          {/* Witch Hat Pointy Cone */}
          <path
            d="M82 38 Q96 -14 128 -18 Q118 4 134 38 Z"
            fill="#7E22CE"
            stroke="#3B0764"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Orange Hat Ribbon + Gold Buckle */}
          <path d="M84 34 Q108 40 132 34" fill="none" stroke="#FB923C" strokeWidth="6" strokeLinecap="round" />
          <rect x="103" y="31" width="10" height="8" rx="1.5" fill="#FACC15" stroke="#92400E" strokeWidth="1.6" />

          {/* Cute Mini Smiling Pumpkin next to left paw */}
          <g transform="translate(18, 162)">
            <path d="M18 4 Q20 -2 23 1" fill="none" stroke="#15803D" strokeWidth="3" strokeLinecap="round" />
            <ellipse cx="12" cy="18" rx="9" ry="12" fill="#F97316" stroke="#9A3412" strokeWidth="2" />
            <ellipse cx="24" cy="18" rx="9" ry="12" fill="#F97316" stroke="#9A3412" strokeWidth="2" />
            <ellipse cx="18" cy="18" rx="9" ry="13" fill="#FB923C" stroke="#9A3412" strokeWidth="2" />
            <circle cx="14" cy="16" r="1.8" fill="#431407" />
            <circle cx="22" cy="16" r="1.8" fill="#431407" />
            <path d="M14 21 Q18 25 22 21" fill="none" stroke="#431407" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        </g>
      );

    case 'loy_krathong':
      // Cute Thai golden floral crown + glowing Lotus Krathong beside left paw + full moon
      return (
        <g className="pointer-events-none">
          {/* Glowing Golden Full Moon in upper-left */}
          <circle cx="34" cy="24" r="14" fill="#FEF08A" stroke="#FACC15" strokeWidth="2" opacity="0.9" />

          {/* Golden Thai Floral Diadem on head */}
          <path
            d="M84 42 Q110 24 136 42 Q110 35 84 42 Z"
            fill="#FACC15"
            stroke="#A16207"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M110 18 L116 32 L104 32 Z" fill="#FACC15" stroke="#A16207" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="110" cy="31" r="3.5" fill="#F472B6" stroke="#9D174D" strokeWidth="1.5" />

          {/* Mini Banana-Leaf Krathong with Pink Lotus & Glowing Candle */}
          <g transform="translate(14, 162)">
            {/* Banana leaf base */}
            <path d="M4 20 L36 20 L31 30 L9 30 Z" fill="#22C55E" stroke="#15803D" strokeWidth="2" strokeLinejoin="round" />
            {/* Lotus petals */}
            <ellipse cx="13" cy="18" rx="6" ry="4" transform="rotate(-20 13 18)" fill="#F9A8D4" stroke="#DB2777" strokeWidth="1.5" />
            <ellipse cx="27" cy="18" rx="6" ry="4" transform="rotate(20 27 18)" fill="#F9A8D4" stroke="#DB2777" strokeWidth="1.5" />
            <ellipse cx="20" cy="16" rx="5" ry="6" fill="#F472B6" stroke="#DB2777" strokeWidth="1.5" />
            {/* Candle & flame */}
            <rect x="18.5" y="7" width="3" height="9" rx="1" fill="#FEF08A" stroke="#CA8A04" strokeWidth="1" />
            <path d="M20 0 Q23 4 20 7 Q17 4 20 0 Z" fill="#FB923C" />
          </g>
        </g>
      );

    case 'normal':
    default:
      return null;
  }
};
