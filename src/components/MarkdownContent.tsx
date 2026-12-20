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
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  );
}
