#pragma once
#include <string>

namespace matching_brackets {
std::string clean_string(std::string const& string);
bool chop(std::string& string, int index0, int index1);
bool check(std::string string);

}  // namespace matching_brackets
