import { TextPipe } from './text.pipe';

describe('format pipe', () => {
  const format = (text: string) => new TextPipe().transform(text);

  it('capitalizes the first word of the Text', () => {
    expect(format('Father, I will that they be with me')).toBe('<p>FATHER, I will that they be with me</p>');
  });

  it('puts each line of the Text in its own paragraph', () => {
    expect(format('The first passage.\nThe second passage.')).toBe(
      '<p>THE first passage.</p>\n<p>The second passage.</p>',
    );
  });

  it('highlights LORD and possessive LORD\'S', () => {
    expect(format("Bless the LORD, the LORD'S name")).toBe(
      "<p>BLESS the <span class='lord'>LORD</span>, the <span class='lord'>LORD's</span> name</p>",
    );
  });

  it("highlights LORD in a lowercase possessive LORD's", () => {
    expect(format("Fight the LORD's battles")).toBe(
      "<p>FIGHT the <span class='lord'>LORD</span>'s battles</p>",
    );
  });

  it('does not highlight LORD when it is followed by a non-breaking space entity', () => {
    expect(format('Praise the LORD&nbsp;always')).toBe('<p>PRAISE the LORD&nbsp;always</p>');
  });
});
