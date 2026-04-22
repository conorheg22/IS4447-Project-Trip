import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import FormField from '../components/FormField';

jest.mock('../hooks/useTheme', () => ({
  useTheme: () => ({
    colors: {
      text: '#111827',
      textSecondary: '#6B7280',
      textDisabled: '#D1D5DB',
      surface: '#FFFFFF',
      border: '#E5E7EB',
      danger: '#FF6B6B',
      primary: '#6C63FF',
    },
  }),
}));

describe('FormField', () => {
  it('renders the label', () => {
    const { getByText } = render(
      <FormField label="Username" value="" onChangeText={() => {}} />,
    );
    expect(getByText('Username')).toBeTruthy();
  });

  it('renders the placeholder text', () => {
    const { getByPlaceholderText } = render(
      <FormField label="Email" value="" onChangeText={() => {}} placeholder="you@example.com" />,
    );
    expect(getByPlaceholderText('you@example.com')).toBeTruthy();
  });

  it('displays an error message when error prop is provided', () => {
    const { getByText } = render(
      <FormField label="Password" value="" onChangeText={() => {}} error="Password is required" />,
    );
    expect(getByText('Password is required')).toBeTruthy();
  });

  it('does not render an error when error prop is undefined', () => {
    const { queryByText } = render(
      <FormField label="Username" value="" onChangeText={() => {}} />,
    );
    expect(queryByText('Password is required')).toBeNull();
  });

  it('calls onChangeText when text is entered', () => {
    const onChangeMock = jest.fn();
    const { getByPlaceholderText } = render(
      <FormField label="Name" value="" onChangeText={onChangeMock} placeholder="Enter name" />,
    );
    fireEvent.changeText(getByPlaceholderText('Enter name'), 'Alice');
    expect(onChangeMock).toHaveBeenCalledWith('Alice');
  });

  it('shows Show button for password fields', () => {
    const { getByText } = render(
      <FormField label="Password" value="secret" onChangeText={() => {}} secureTextEntry />,
    );
    expect(getByText('Show')).toBeTruthy();
  });

  it('toggles to Hide after pressing Show', () => {
    const { getByText } = render(
      <FormField label="Password" value="secret" onChangeText={() => {}} secureTextEntry />,
    );
    fireEvent.press(getByText('Show'));
    expect(getByText('Hide')).toBeTruthy();
  });

  it('toggles back to Show after pressing Hide', () => {
    const { getByText } = render(
      <FormField label="Password" value="secret" onChangeText={() => {}} secureTextEntry />,
    );
    fireEvent.press(getByText('Show'));
    fireEvent.press(getByText('Hide'));
    expect(getByText('Show')).toBeTruthy();
  });

  it('does not show Show/Hide toggle for non-password fields', () => {
    const { queryByText } = render(
      <FormField label="Username" value="alice" onChangeText={() => {}} />,
    );
    expect(queryByText('Show')).toBeNull();
    expect(queryByText('Hide')).toBeNull();
  });
});
