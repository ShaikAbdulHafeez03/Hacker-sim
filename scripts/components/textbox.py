import pygame

class TextBox:
    def __init__(self, screen, width, height, header_text, para_text,
                 align="center", text_align="left",
                 header_font_size=32, para_font_size=20,
                 bg_color=(10, 10, 10), border_color=(0, 180, 0), text_color=(0, 255, 0)):

        self.screen = screen
        self.screen_width, self.screen_height = screen.get_size()

        self.width = width
        self.height = height
        self.align = align
        self.text_align = text_align

        self.border_radius = 50

        self.header_text = header_text
        self.para_text = para_text
        self.bg_color = bg_color
        self.border_color = border_color
        self.text_color = text_color

        self.header_font = pygame.font.SysFont('Consolas', header_font_size)
        self.para_font = pygame.font.SysFont('Consolas', para_font_size)

        self.header_surface = self.header_font.render(self.header_text, True, self.text_color)
        self.para_surfaces = self.render_paragraph(self.para_text)

        self.rect = self.calculate_position()

    def calculate_position(self):
        x = 0
        y = 0

        align = self.align.lower()

        if "left" in align:
            x = 20
        elif "right" in align:
            x = self.screen_width - self.width - 20
        elif "center" in align:
            x = (self.screen_width - self.width) // 2

        if "top" in align:
            y = 20
        elif "bottom" in align:
            y = self.screen_height - self.height - 20
        elif align == "center" or ("center" in align and "top" not in align and "bottom" not in align):
            y = (self.screen_height - self.height) // 2

        return pygame.Rect(x, y, self.width, self.height)

    def render_paragraph(self, text):
        words = text.split(' ')
        lines = []
        current_line = ''
        max_width = self.width - 20

        for word in words:
            test_line = current_line + word + ' '
            test_surface = self.para_font.render(test_line, True, self.text_color)
            if test_surface.get_width() <= max_width:
                current_line = test_line
            else:
                lines.append(current_line.strip())
                current_line = word + ' '

        lines.append(current_line.strip())

        surfaces = [self.para_font.render(line, True, self.text_color) for line in lines]
        return surfaces

    def draw(self, surface):
        # Draw background and border
        # pygame.draw.rect(surface, self.bg_color, self.rect, border_radius=self.border_radius)
        # pygame.draw.rect(surface, self.border_color, self.rect, 2, border_radius=self.border_radius)

        # Align header
        header_x = self.rect.x + 10
        if self.text_align == "center":
            header_x = self.rect.centerx - self.header_surface.get_width() // 2
        elif self.text_align == "right":
            header_x = self.rect.right - self.header_surface.get_width() - 10

        surface.blit(self.header_surface, (header_x, self.rect.y + 10))

        # Align and draw paragraph
        y_offset = self.rect.y + 60
        for line_surface in self.para_surfaces:
            para_x = self.rect.x + 10
            if self.text_align == "center":
                para_x = self.rect.centerx - line_surface.get_width() // 2
            elif self.text_align == "right":
                para_x = self.rect.right - line_surface.get_width() - 10

            surface.blit(line_surface, (para_x, y_offset))
            y_offset += line_surface.get_height() + 5
