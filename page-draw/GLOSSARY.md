# page-draw

Local annotation of the webpage the user is viewing.

## Language

**Annotation**:
A drawing or text mark added over a webpage to explain, emphasize, or sketch
something without becoming part of the webpage's own content.
_Avoid_: Page edit

**Drawing**:
The collection of annotations belonging to one page session.
_Avoid_: Saved project

**Page session**:
A temporary annotation workspace for one webpage in one tab. Hiding the
editor preserves it; refresh or full navigation ends it, while a same-document
path/query change clears its drawing and history.
_Avoid_: Saved page

**Group**:
A collection of annotations manipulated together as a unit.
_Avoid_: Layer

**Annotation editor**:
The tools and controls used to create and modify annotations over the current
webpage.
_Avoid_: Whiteboard, Excalidraw clone

**Draw mode**:
The interaction mode in which input over the page creates or edits annotations.
_Avoid_: Page-edit mode

**Browse mode**:
The interaction mode in which annotations remain visible while the user
interacts with the underlying webpage.
_Avoid_: Editor closed

**Dock**:
The annotation editor's tool and action controls arranged along the right side
of the page.
_Avoid_: Extension popup
