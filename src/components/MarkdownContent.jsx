import { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { extractText, slugifyHeading } from '../lib/format';
import Icon from './Icon';

export default function MarkdownContent({ content }) {
  const components = useMemo(() => {
    const seen = new Map();
    const makeHeading = (Tag) => ({ children }) => {
      const base = slugifyHeading(extractText(children));
      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      const id = count === 0 ? base : `${base}-${count}`;
      return <Tag id={id}>{children}</Tag>;
    };

    return {
      h1: makeHeading('h2'),
      h2: makeHeading('h2'),
      h3: makeHeading('h3'),
      h4: makeHeading('h4'),
      a: ({ href, children, ...props }) => (
        <a href={href} {...props} target={href?.startsWith('http') ? '_blank' : undefined} rel={href?.startsWith('http') ? 'noopener noreferrer' : undefined}>
          {children}
        </a>
      ),
      img: ({ src, alt }) => <img src={src} alt={alt || 'Note attachment'} loading="lazy" />,
      pre: ({ children }) => {
        const code = extractText(children).replace(/\n$/, '');
        return (
          <div className="code-block">
            <button
              className="copy-code"
              type="button"
              aria-label="Copy code example"
              title="Copy code"
              onClick={() => navigator.clipboard?.writeText(code)}
            >
              <Icon name="copy" size={14} />
              <span>Copy</span>
            </button>
            <pre>{children}</pre>
          </div>
        );
      },
      table: ({ children }) => <div className="table-scroll"><table>{children}</table></div>,
    };
  }, [content]);

  return (
    <div className="markdown-body">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content || ''}
      </ReactMarkdown>
    </div>
  );
}