import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { ProgressiveSectionList } from '@/components/effects/ProgressiveSectionList';
import { saveWorkspaceScrollPosition } from '@/components/layout/ScrollWorkspacePage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getDataClient } from '@/lib/data';
import { BookCover } from './BookCover';

export function ExploreLibraryPage() {
  const dataClient = getDataClient();
  const [search, setSearch] = useState('');
  const [categorySlug, setCategorySlug] = useState('all');
  const [section, setSection] = useState<'all' | 'resources'>('all');

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => dataClient.listCategories(),
  });

  const { data: books = [], isLoading } = useQuery({
    queryKey: ['books', search, categorySlug, section],
    queryFn: () =>
      dataClient.listBooks({
        search,
        categorySlug,
        onlyStudentResources: section === 'resources',
      }),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-xl border border-[color:var(--surface-border)] bg-[var(--surface-glass)] backdrop-blur-[8px] px-5 py-4 shadow-espresso">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Explore Library</h2>
          <p className="text-sm text-muted-foreground">
            Browse public-domain classics and open-license student study guides.
          </p>
          <p className="font-cursive font-medium text-lg text-mocha dark:text-[#f3e9dc] mt-0.5">
            Brew a cup, find your next chapter.
          </p>
        </div>

        <Tabs
          value={section}
          onValueChange={(v) => setSection(v === 'resources' ? 'resources' : 'all')}
        >
          <TabsList>
            <TabsTrigger value="all">All Books</TabsTrigger>
            <TabsTrigger value="resources">Student Resources</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Search and Category Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <Input
            aria-label="Search library"
            placeholder="Search by title, author, or keyword..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="sm:w-64">
          <label htmlFor="category-filter" className="sr-only">
            Filter by category
          </label>
          <select
            id="category-filter"
            value={categorySlug}
            onChange={(e) => setCategorySlug(e.target.value)}
            className="flex h-9 w-full rounded-md border border-[color:var(--surface-border)] bg-[var(--surface-glass)] backdrop-blur-[8px] px-3 py-1 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading catalogue...</p>
      ) : books.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No matching books or student resources found. Try clearing your filters.
          </CardContent>
        </Card>
      ) : (
        <ProgressiveSectionList
          items={books}
          initialCount={6}
          stepCount={6}
          resetKey={`${search}-${categorySlug}-${section}`}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          renderItem={(book) => (
            <Card key={book.id} className="flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex gap-4">
                  <BookCover
                    title={book.title}
                    author={book.author}
                    coverUrl={book.coverUrl}
                    isbn={book.isbn}
                    className="w-20 shrink-0"
                  />
                  <div className="min-w-0 space-y-1">
                    <CardTitle className="text-base leading-snug line-clamp-2">
                      {book.title}
                    </CardTitle>
                    <CardDescription>{book.author}</CardDescription>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {book.categoryName && (
                        <Badge variant="secondary" className="text-[11px]">
                          {book.categoryName}
                        </Badge>
                      )}
                      {book.isStudentResource && (
                        <Badge variant="outline" className="text-[11px]">
                          Student Resource
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex-1">
                <p className="text-sm text-muted-foreground line-clamp-3">{book.description}</p>
              </CardContent>
              <CardFooter className="flex justify-between gap-2 pt-2">
                <Button asChild variant="outline" size="sm" className="flex-1" onClick={saveWorkspaceScrollPosition}>
                  <Link to={`/library/${book.id}`}>Details</Link>
                </Button>
                <Button asChild size="sm" className="flex-1" onClick={saveWorkspaceScrollPosition}>
                  <Link to={`/library/${book.id}/read`}>Read</Link>
                </Button>
              </CardFooter>
            </Card>
          )}
        />
      )}
    </div>
  );
}
