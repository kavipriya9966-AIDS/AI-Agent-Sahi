import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownContentProps {
  content: string;
  rtl?: boolean;
  className?: string;
}

export function MarkdownContent({ content, rtl = false, className = '' }: MarkdownContentProps) {
  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      className={`prose-academic break-words ${rtl ? 'text-right' : 'text-left'} ${className}`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children, ...props }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-[#2563EB]/50 underline-offset-2 text-[#1D4ED8] hover:text-[#1E40AF] dark:text-[#60A5FA] dark:hover:text-[#93C5FD]"
              {...props}
            >
              {children}
            </a>
          ),
          table: ({ children, ...props }) => (
            <div className="my-3 overflow-x-auto">
              <table {...props}>{children}</table>
            </div>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
